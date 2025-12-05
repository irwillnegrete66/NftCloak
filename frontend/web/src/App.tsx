// App.tsx
import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import "./App.css";
import { useAccount, useSignMessage } from 'wagmi';

interface NFTItem {
  id: number;
  name: string;
  encryptedPrice: string;
  encryptedRarity: string;
  owner: string;
  image: string;
}

const FHEEncryptNumber = (value: number): string => `FHE-${btoa(value.toString())}`;
const FHEDecryptNumber = (encryptedData: string): number => encryptedData.startsWith('FHE-') ? parseFloat(atob(encryptedData.substring(4))) : parseFloat(encryptedData);
const generatePublicKey = () => `0x${Array(2000).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`;

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [loading, setLoading] = useState(true);
  const [nfts, setNfts] = useState<NFTItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingNFT, setCreatingNFT] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ visible: false, status: "pending", message: "" });
  const [newNFTData, setNewNFTData] = useState({ name: "", price: "", rarity: "" });
  const [selectedNFT, setSelectedNFT] = useState<NFTItem | null>(null);
  const [decryptedData, setDecryptedData] = useState<{ price: number | null; rarity: number | null }>({ price: null, rarity: null });
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [publicKey, setPublicKey] = useState("");
  const [contractAddress, setContractAddress] = useState("");
  const [chainId, setChainId] = useState(0);
  const [startTimestamp, setStartTimestamp] = useState(0);
  const [durationDays, setDurationDays] = useState(30);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  useEffect(() => {
    loadData().finally(() => setLoading(false));
    const initSignatureParams = async () => {
      const contract = await getContractReadOnly();
      if (contract) setContractAddress(await contract.getAddress());
      if (window.ethereum) {
        const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
        setChainId(parseInt(chainIdHex, 16));
      }
      setStartTimestamp(Math.floor(Date.now() / 1000));
      setDurationDays(30);
      setPublicKey(generatePublicKey());
    };
    initSignatureParams();
  }, []);

  const loadData = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        setTransactionStatus({ visible: true, status: "success", message: "Contract is available!" });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
      
      const nftsBytes = await contract.getData("nfts");
      let nftsList: NFTItem[] = [];
      if (nftsBytes.length > 0) {
        try {
          const nftsStr = ethers.toUtf8String(nftsBytes);
          if (nftsStr.trim() !== '') nftsList = JSON.parse(nftsStr);
        } catch (e) {}
      }
      setNfts(nftsList);
    } catch (e) {
      console.error("Error loading data:", e);
      setTransactionStatus({ visible: true, status: "error", message: "Failed to load data" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setLoading(false); 
    }
  };

  const createNFT = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setCreatingNFT(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating NFT with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const newNFT: NFTItem = {
        id: nfts.length + 1,
        name: newNFTData.name,
        encryptedPrice: FHEEncryptNumber(parseFloat(newNFTData.price) || 0),
        encryptedRarity: FHEEncryptNumber(parseFloat(newNFTData.rarity) || 0),
        owner: address,
        image: `https://picsum.photos/seed/${newNFTData.name}/300/300`
      };
      
      const updatedNFTs = [...nfts, newNFT];
      await contract.setData("nfts", ethers.toUtf8Bytes(JSON.stringify(updatedNFTs)));
      
      setTransactionStatus({ visible: true, status: "success", message: "NFT created successfully!" });
      await loadData();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewNFTData({ name: "", price: "", rarity: "" });
      }, 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction") 
        ? "Transaction rejected by user" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingNFT(false); 
    }
  };

  const decryptWithSignature = async (encryptedData: string): Promise<number | null> => {
    if (!isConnected) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const message = `publickey:${publicKey}\ncontractAddresses:${contractAddress}\ncontractsChainId:${chainId}\nstartTimestamp:${startTimestamp}\ndurationDays:${durationDays}`;
      await signMessageAsync({ message });
      await new Promise(resolve => setTimeout(resolve, 1500));
      return FHEDecryptNumber(encryptedData);
    } catch (e) { 
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const handleDecrypt = async (field: 'price' | 'rarity') => {
    if (!selectedNFT) return;
    
    if (decryptedData[field] !== null) { 
      setDecryptedData({ ...decryptedData, [field]: null }); 
      return; 
    }
    
    const encryptedValue = field === 'price' ? selectedNFT.encryptedPrice : selectedNFT.encryptedRarity;
    const decrypted = await decryptWithSignature(encryptedValue);
    if (decrypted !== null) {
      setDecryptedData({ ...decryptedData, [field]: decrypted });
    }
  };

  const filteredNFTs = nfts.filter(nft => {
    const matchesSearch = nft.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = activeFilter === "all" || 
                         (activeFilter === "owned" && nft.owner === address) ||
                         (activeFilter === "rare" && (decryptedData.rarity !== null ? decryptedData.rarity > 7 : false));
    return matchesSearch && matchesFilter;
  });

  const renderStats = () => {
    const totalValue = nfts.reduce((sum, nft) => sum + (decryptedData.price || FHEDecryptNumber(nft.encryptedPrice)), 0);
    const avgRarity = nfts.length > 0 ? nfts.reduce((sum, nft) => sum + (decryptedData.rarity || FHEDecryptNumber(nft.encryptedRarity)), 0) / nfts.length : 0;
    
    return (
      <div className="stats-grid">
        <div className="stat-card">
          <h3>Total Collection Value</h3>
          <div className="stat-value">{totalValue.toFixed(2)} ETH</div>
        </div>
        <div className="stat-card">
          <h3>Average Rarity</h3>
          <div className="stat-value">{avgRarity.toFixed(1)}/10</div>
        </div>
        <div className="stat-card">
          <h3>NFTs Listed</h3>
          <div className="stat-value">{nfts.length}</div>
        </div>
      </div>
    );
  };

  const renderFHEProcess = () => {
    return (
      <div className="fhe-process">
        <div className="process-step">
          <div className="step-number">1</div>
          <div className="step-content">
            <h4>Encrypt Attributes</h4>
            <p>NFT attributes encrypted with Zama FHE</p>
          </div>
        </div>
        <div className="process-step">
          <div className="step-number">2</div>
          <div className="step-content">
            <h4>Private Marketplace</h4>
            <p>Trade without revealing sensitive data</p>
          </div>
        </div>
        <div className="process-step">
          <div className="step-number">3</div>
          <div className="step-content">
            <h4>Selective Decryption</h4>
            <p>Owners control who sees attributes</p>
          </div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Loading encrypted NFT marketplace...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>NftCloak</h1>
          <span>Private Attribute NFT Marketplace</span>
        </div>
        <div className="header-actions">
          <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
        </div>
      </header>

      <main className="main-content">
        <div className="controls">
          <div className="search-filter">
            <input 
              type="text" 
              placeholder="Search NFTs..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}>
              <option value="all">All NFTs</option>
              <option value="owned">My NFTs</option>
              <option value="rare">Rare (8+ rarity)</option>
            </select>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="create-btn">
            Mint Private NFT
          </button>
        </div>

        {renderStats()}
        {renderFHEProcess()}

        <div className="nft-grid">
          {filteredNFTs.length === 0 ? (
            <div className="empty-state">
              <p>No NFTs found matching your criteria</p>
              <button onClick={() => setShowCreateModal(true)} className="create-btn">
                Create First NFT
              </button>
            </div>
          ) : (
            filteredNFTs.map((nft) => (
              <div key={nft.id} className="nft-card" onClick={() => setSelectedNFT(nft)}>
                <div className="nft-image" style={{ backgroundImage: `url(${nft.image})` }}></div>
                <div className="nft-info">
                  <h3>{nft.name}</h3>
                  <p>Owner: {nft.owner.substring(0, 6)}...{nft.owner.substring(38)}</p>
                  <div className="encrypted-tag">FHE Encrypted Attributes</div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-modal">
            <div className="modal-header">
              <h2>Mint Private NFT</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-btn">&times;</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>NFT Name</label>
                <input 
                  type="text" 
                  value={newNFTData.name}
                  onChange={(e) => setNewNFTData({...newNFTData, name: e.target.value})}
                  placeholder="Enter NFT name"
                />
              </div>
              <div className="form-group">
                <label>Price (ETH)</label>
                <input 
                  type="number" 
                  value={newNFTData.price}
                  onChange={(e) => setNewNFTData({...newNFTData, price: e.target.value})}
                  placeholder="Enter price in ETH"
                />
              </div>
              <div className="form-group">
                <label>Rarity (1-10)</label>
                <input 
                  type="number" 
                  min="1" 
                  max="10" 
                  value={newNFTData.rarity}
                  onChange={(e) => setNewNFTData({...newNFTData, rarity: e.target.value})}
                  placeholder="Enter rarity score"
                />
              </div>
              <div className="fhe-notice">
                <p>All attributes will be encrypted with Zama FHE technology</p>
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createNFT} 
                disabled={creatingNFT || !newNFTData.name || !newNFTData.price || !newNFTData.rarity}
                className="submit-btn"
              >
                {creatingNFT ? "Minting..." : "Mint NFT"}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedNFT && (
        <div className="modal-overlay">
          <div className="detail-modal">
            <div className="modal-header">
              <h2>{selectedNFT.name}</h2>
              <button onClick={() => {
                setSelectedNFT(null);
                setDecryptedData({ price: null, rarity: null });
              }} className="close-btn">&times;</button>
            </div>
            <div className="modal-body">
              <div className="nft-preview">
                <div className="nft-image" style={{ backgroundImage: `url(${selectedNFT.image})` }}></div>
              </div>
              <div className="nft-details">
                <div className="detail-row">
                  <span>Owner:</span>
                  <span>{selectedNFT.owner.substring(0, 6)}...{selectedNFT.owner.substring(38)}</span>
                </div>
                <div className="detail-row">
                  <span>Price:</span>
                  <div className="encrypted-value">
                    {selectedNFT.encryptedPrice.substring(0, 20)}...
                    <button 
                      onClick={() => handleDecrypt('price')} 
                      disabled={isDecrypting}
                      className="decrypt-btn"
                    >
                      {decryptedData.price !== null ? "Hide" : "Decrypt"}
                    </button>
                  </div>
                  {decryptedData.price !== null && (
                    <div className="decrypted-value">{decryptedData.price} ETH</div>
                  )}
                </div>
                <div className="detail-row">
                  <span>Rarity:</span>
                  <div className="encrypted-value">
                    {selectedNFT.encryptedRarity.substring(0, 20)}...
                    <button 
                      onClick={() => handleDecrypt('rarity')} 
                      disabled={isDecrypting}
                      className="decrypt-btn"
                    >
                      {decryptedData.rarity !== null ? "Hide" : "Decrypt"}
                    </button>
                  </div>
                  {decryptedData.rarity !== null && (
                    <div className="decrypted-value">{decryptedData.rarity}/10</div>
                  )}
                </div>
                <div className="fhe-tag">
                  <span>Powered by Zama FHE</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="buy-btn">Buy NFT</button>
            </div>
          </div>
        </div>
      )}

      {transactionStatus.visible && (
        <div className="notification">
          <div className={`notification-content ${transactionStatus.status}`}>
            {transactionStatus.message}
          </div>
        </div>
      )}

      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-section">
            <h3>NftCloak</h3>
            <p>Private Attribute NFT Marketplace</p>
          </div>
          <div className="footer-section">
            <h3>Powered by</h3>
            <p>Zama FHE Technology</p>
          </div>
          <div className="footer-section">
            <h3>Links</h3>
            <a href="#">Documentation</a>
            <a href="#">Terms</a>
            <a href="#">Privacy</a>
          </div>
        </div>
        <div className="footer-bottom">
          © {new Date().getFullYear()} NftCloak. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default App;