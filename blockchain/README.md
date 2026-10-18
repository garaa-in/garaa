# Garaa Blockchain Credential Registry

This module implements the decentralized verification and cryptographic anchoring layer for the **Garaa B2B Identity & Document Verification Platform**.

It provides immutable, tamper-evident cryptographic commitments of document verification decisions without storing any Personally Identifiable Information (PII) on the blockchain.

---

## Directory Structure

```
blockchain/
├── contracts/
│   └── GaraaCredentialRegistry.sol   # Solidity smart contract (v0.8.20)
├── scripts/
│   ├── deploy.js                     # Automated deployment script
│   └── verify-credential.js          # Canonicalization and hash verification CLI
├── test/
│   └── GaraaCredentialRegistry.test.js # Automated Hardhat unit test suite
├── docs/
│   └── architecture.md               # Technical architecture & threat model
├── hardhat.config.js                 # Hardhat configuration
├── package.json                      # Dependencies and scripts
└── README.md                         # This documentation
```

---

## Core Capabilities

1. **Cryptographic Commitment Anchoring**: Anchors SHA-256 digests (`bytes32`) bound to unique Garaa Credential IDs (`GAR-XXXX-XXXX-XXXX`).
2. **Zero PII Leakage**: Strictly non-PII canonical schema (`GARAA-CS-1.0`). No names, government ID numbers, photos, or biometrics are ever posted on-chain.
3. **Duplicate Detection**: Prevents registering duplicate Credential IDs or associating duplicate hashes across distinct credentials.
4. **Lifecycle & Versioning**: Maintains version history for amended audits and supports auditable revocation with mandatory justification.
5. **Role-Based Access Control**: Contract owner can add or remove authorized registrar accounts.
6. **Truthful Status Reporting**: Distinguishes between `Not Anchored`, `Pending`, `Integrity Confirmed`, `Integrity Mismatch`, `Revoked`, `Unavailable`, and `Failed`.

---

## Quickstart & Commands

All commands can be executed from the repository root or from within the `blockchain/` directory.

### 1. Install Dependencies
```bash
# From workspace root:
npm.cmd --prefix blockchain install
```

### 2. Compile Smart Contracts
```bash
# From workspace root:
npx.cmd --prefix blockchain hardhat compile
```

### 3. Run Automated Tests
```bash
# Run the complete test suite:
npx.cmd --prefix blockchain hardhat test
```

### 4. Run Canonicalization & Verification Tool
```bash
node blockchain/scripts/verify-credential.js
```

### 5. Local Hardhat Node & Deployment
```bash
# Start local node:
npx.cmd --prefix blockchain hardhat node

# Deploy registry to local node (in a second terminal):
npx.cmd --prefix blockchain hardhat run blockchain/scripts/deploy.js --network localhost
```

---

## Environment Configuration

Configure the following variables in your `.env` file (see `.env.example` in repo root):

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `BLOCKCHAIN_RPC_URL` | JSON-RPC provider endpoint for the blockchain network | `http://127.0.0.1:8545` |
| `REGISTRY_CONTRACT_ADDRESS` | Address of deployed `GaraaCredentialRegistry` contract | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| `DEPLOYER_PRIVATE_KEY` | Private key for deployer / authorized registrar account | *Secured hex key* |
| `SEPOLIA_RPC_URL` | Optional Ethereum Sepolia testnet RPC endpoint | `https://rpc.sepolia.org` |
| `POLYGON_AMOY_RPC_URL` | Optional Polygon Amoy testnet RPC endpoint | `https://rpc-amoy.polygon.technology` |

---

## Canonical Record Format (`GARAA-CS-1.0`)

Before anchoring or verifying, verification records are canonicalized into alphabetical JSON:

```json
{
  "caseId": "VR-2026-8419",
  "credentialId": "GAR-7F2A-8B10-C34E",
  "documentCategory": "aadhaar",
  "documentType": "Aadhaar Card",
  "issuer": "Garaa Security Verification Engine",
  "riskLevel": "LOW",
  "timestamp": "1776510000000",
  "verificationStatus": "VERIFIED"
}
```

The SHA-256 hash is computed across this deterministic byte stream and stored on-chain as `bytes32`. Any subsequent alteration to the verification status or metadata causes an immediate `Integrity Mismatch`.
