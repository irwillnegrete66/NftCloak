# NftCloak: A Private Attribute NFT Marketplace

NftCloak is an innovative NFT marketplace designed to keep certain attributes of NFTs encrypted, ensuring that only the owner or authorized parties can view them. This unique functionality is powered by **Zama's Fully Homomorphic Encryption (FHE) technology**, enabling a new level of privacy and interaction in the realm of digital art and collectibles.

## The Problem: Privacy in the NFT Space

As the NFT market continues to expand, so does the need for privacy concerning the attributes of these digital assets. Traditional NFT marketplaces expose all attributes publicly, often leaving sensitive information vulnerable to unauthorized access. Artists and creators may want to keep certain attributes of their creations private, such as the underlying code of an artwork or the detailed analytics of an NFT sale. This lack of privacy can stifle creativity and innovations in the NFT ecosystem.

## The FHE Solution: Enhancing Privacy with Zama's Technology

NftCloak leverages Zama's FHE technology to tackle the privacy issues inherent in NFT marketplaces. By utilizing Zama's open-source libraries like **Concrete**, **TFHE-rs**, and the **zama-fhe SDK**, NftCloak allows users to encrypt specific NFT attributes. This enables creators to share and sell NFTs while keeping certain details hidden from the public eye. The ability to perform private computations, such as games and interactions based on encrypted attributes, transforms how users can engage with NFTs, enriching both gaming and artistic experiences.

## Key Features

- **FHE-Based NFT Attribute Encryption:** Maintain the confidentiality of NFT attributes while retaining usability and marketability.
- **Authorized Attribute Decryption:** Only owners or authorized parties can view encrypted properties, ensuring maximum control and privacy.
- **Private Computations on Encrypted Attributes:** Engage in interactive experiences, such as games or contests, based on confidential data.
- **Support for Auctions and Trades with Privacy:** Conduct secure NFT auctions while protecting sensitive information about items on sale.
- **Minimalist High-End Art Gallery Style:** Experience a clean and elegant platform for showcasing and trading NFTs.

## Technology Stack

- **Zama FHE SDK** (primary component for confidential computing)
- **Node.js** (for server-side development)
- **Hardhat** or **Foundry** (for Ethereum smart contract development)
- **Solidity** (for writing smart contracts)
- **React** or **Vue.js** (for front-end development)

## Directory Structure

```plaintext
NftCloak/
│
├── contracts/
│   └── NftCloak.sol   # Smart contract for the NFT Marketplace
│
├── scripts/
│   └── deploy.js       # Script to deploy contracts
│
├── test/
│   └── NftCloak.test.js # Tests for smart contracts
│
├── src/
│   ├── components/     # React/Vue components for the front end
│   └── App.js          # Main application file
│
├── package.json         # Project dependencies
└── README.md            # Project documentation
```

## Installation Guide

Ensure you have the following installed on your system before proceeding:

- **Node.js** (version 14.x or later)
- **Hardhat** or **Foundry** (for Ethereum development)

1. **Download the Project:**
   Download the project files to your local machine (do not use `git clone`).

2. **Navigate to the Project Directory:**
   Open your terminal and change into the project directory.

3. **Install Dependencies:**
   Run the following command to install the required libraries, including Zama FHE components:

   ```bash
   npm install
   ```

This command fetches all necessary dependencies to get NftCloak up and running, including Zama's FHE libraries.

## Build & Run Guide

After installing the dependencies, you can proceed with compiling and running the project:

1. **Compile the Smart Contracts:**
   Execute the following command to compile your smart contracts using Hardhat or Foundry:

   ```bash
   npx hardhat compile
   ```

2. **Run Tests:**
   Ensure that everything works as expected by running the tests:

   ```bash
   npx hardhat test
   ```

3. **Deploy the Smart Contracts:**
   Use the following command to deploy your smart contracts to the Ethereum network:

   ```bash
   npx hardhat run scripts/deploy.js
   ```

4. **Start the Application:**
   Finally, launch the application with:

   ```bash
   npm start
   ```

Your NftCloak marketplace should now be live and ready to showcase encrypted NFTs!

## Example Code Snippet

Here’s a brief example of how to create an NFT with encrypted attributes:

```solidity
pragma solidity ^0.8.0;

import "./NftCloak.sol";

contract NFTCreator {
    NftCloak public nftCloak;

    constructor(address _nftCloakAddress) {
        nftCloak = NftCloak(_nftCloakAddress);
    }

    function createEncryptedNFT(
        string memory _name,
        string memory _encryptedAttributes
    ) public {
        nftCloak.mintNFT(msg.sender, _name, _encryptedAttributes);
    }
}
```

This snippet demonstrates how to use NftCloak’s functionality to create an NFT with encrypted attributes, ensuring that sensitive information remains private.

## Acknowledgements

**Powered by Zama**: A heartfelt thanks to the Zama team for their pioneering work in the field of Fully Homomorphic Encryption. Their open-source tools empower developers to create secure and private blockchain applications, revolutionizing the digital asset landscape. The fusion of privacy and creativity through technology is what makes projects like NftCloak possible!