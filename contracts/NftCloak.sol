pragma solidity ^0.8.24;

import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract NftCloakFHE is SepoliaConfig {
    using FHE for euint32;
    using FHE for ebool;

    address public owner;
    mapping(address => bool) public isProvider;
    bool public paused;
    uint256 public cooldownSeconds;
    mapping(address => uint256) public lastSubmissionTime;
    mapping(address => uint256) public lastDecryptionRequestTime;

    struct Batch {
        uint256 id;
        bool isOpen;
        uint256 createdAt;
        uint256 closedAt;
    }
    uint256 public currentBatchId;
    mapping(uint256 => Batch) public batches;
    mapping(uint256 => mapping(uint256 => euint32)) public encryptedAttributes; // batchId => tokenId => attribute

    struct DecryptionContext {
        uint256 batchId;
        uint256 tokenId;
        bytes32 stateHash;
        bool processed;
    }
    mapping(uint256 => DecryptionContext) public decryptionContexts;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event ProviderAdded(address indexed provider);
    event ProviderRemoved(address indexed provider);
    event Paused(address account);
    event Unpaused(address account);
    event CooldownSecondsUpdated(uint256 oldCooldown, uint256 newCooldown);
    event BatchOpened(uint256 indexed batchId, uint256 timestamp);
    event BatchClosed(uint256 indexed batchId, uint256 timestamp);
    event EncryptedAttributeSubmitted(uint256 indexed batchId, uint256 indexed tokenId, address indexed provider);
    event DecryptionRequested(uint256 indexed requestId, uint256 indexed batchId, uint256 indexed tokenId);
    event DecryptionCompleted(uint256 indexed requestId, uint256 indexed batchId, uint256 indexed tokenId, uint32 attributeValue);

    error NotOwner();
    error NotProvider();
    error PausedState();
    error CooldownActive();
    error BatchClosedOrInvalid();
    error ReplayAttempt();
    error StateMismatch();
    error InvalidProof();
    error AlreadyInitialized();
    error NotInitialized();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyProvider() {
        if (!isProvider[msg.sender]) revert NotProvider();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert PausedState();
        _;
    }

    modifier respectCooldown() {
        if (block.timestamp < lastSubmissionTime[msg.sender] + cooldownSeconds) {
            revert CooldownActive();
        }
        lastSubmissionTime[msg.sender] = block.timestamp;
        _;
    }

    modifier respectDecryptionCooldown() {
        if (block.timestamp < lastDecryptionRequestTime[msg.sender] + cooldownSeconds) {
            revert CooldownActive();
        }
        lastDecryptionRequestTime[msg.sender] = block.timestamp;
        _;
    }

    constructor() {
        owner = msg.sender;
        isProvider[owner] = true;
        emit ProviderAdded(owner);
        cooldownSeconds = 60; // Default cooldown
        currentBatchId = 1;
        _openBatch(currentBatchId);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        address previousOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(previousOwner, newOwner);
    }

    function addProvider(address provider) external onlyOwner {
        if (!isProvider[provider]) {
            isProvider[provider] = true;
            emit ProviderAdded(provider);
        }
    }

    function removeProvider(address provider) external onlyOwner {
        if (isProvider[provider]) {
            isProvider[provider] = false;
            emit ProviderRemoved(provider);
        }
    }

    function pause() external onlyOwner whenNotPaused {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function setCooldownSeconds(uint256 newCooldownSeconds) external onlyOwner {
        uint256 oldCooldown = cooldownSeconds;
        cooldownSeconds = newCooldownSeconds;
        emit CooldownSecondsUpdated(oldCooldown, newCooldownSeconds);
    }

    function openNewBatch() external onlyOwner whenNotPaused {
        currentBatchId++;
        _openBatch(currentBatchId);
    }

    function _openBatch(uint256 batchId) private {
        batches[batchId] = Batch({id: batchId, isOpen: true, createdAt: block.timestamp, closedAt: 0});
        emit BatchOpened(batchId, block.timestamp);
    }

    function closeBatch(uint256 batchId) external onlyOwner whenNotPaused {
        if (!batches[batchId].isOpen) revert BatchClosedOrInvalid();
        batches[batchId].isOpen = false;
        batches[batchId].closedAt = block.timestamp;
        emit BatchClosed(batchId, block.timestamp);
    }

    function submitEncryptedAttribute(uint256 tokenId, euint32 encryptedAttribute) external onlyProvider whenNotPaused respectCooldown {
        if (!batches[currentBatchId].isOpen) revert BatchClosedOrInvalid();
        encryptedAttributes[currentBatchId][tokenId] = encryptedAttribute;
        emit EncryptedAttributeSubmitted(currentBatchId, tokenId, msg.sender);
    }

    function requestAttributeDecryption(uint256 batchId, uint256 tokenId) external respectDecryptionCooldown {
        if (!_isBatchClosed(batchId)) revert BatchClosedOrInvalid();
        if (!FHE.isInitialized(encryptedAttributes[batchId][tokenId])) revert NotInitialized();

        euint32 memory attributeCt = encryptedAttributes[batchId][tokenId];
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(attributeCt);

        bytes32 stateHash = _hashCiphertexts(cts);

        uint256 requestId = FHE.requestDecryption(cts, this.myCallback.selector);
        decryptionContexts[requestId] = DecryptionContext({
            batchId: batchId,
            tokenId: tokenId,
            stateHash: stateHash,
            processed: false
        });
        emit DecryptionRequested(requestId, batchId, tokenId);
    }

    function myCallback(uint256 requestId, bytes memory cleartexts, bytes memory proof) public {
        if (decryptionContexts[requestId].processed) revert ReplayAttempt();

        DecryptionContext memory ctx = decryptionContexts[requestId];
        uint256 batchId = ctx.batchId;
        uint256 tokenId = ctx.tokenId;

        euint32 memory attributeCt = encryptedAttributes[batchId][tokenId];
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(attributeCt);

        bytes32 currentHash = _hashCiphertexts(cts);
        if (currentHash != ctx.stateHash) {
            revert StateMismatch();
        }

        if (!FHE.checkSignatures(requestId, cleartexts, proof)) {
            revert InvalidProof();
        }

        uint32 attributeValue = abi.decode(cleartexts, (uint32));
        decryptionContexts[requestId].processed = true;
        emit DecryptionCompleted(requestId, batchId, tokenId, attributeValue);
    }

    function _hashCiphertexts(bytes32[] memory cts) internal pure returns (bytes32) {
        return keccak256(abi.encode(cts, address(this)));
    }

    function _isBatchClosed(uint256 batchId) internal view returns (bool) {
        return !batches[batchId].isOpen && batches[batchId].closedAt > 0;
    }

    function _initIfNeeded(euint32 storage ct) internal {
        if (FHE.isInitialized(ct)) revert AlreadyInitialized();
        FHE.asEuint32(0); // Dummy initialization to satisfy FHEVM if needed, actual init happens on first use.
    }

    function _requireInitialized(euint32 storage ct) internal view {
        if (!FHE.isInitialized(ct)) revert NotInitialized();
    }
}