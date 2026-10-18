# Garaa Blockchain Credential Registry Architecture

## 1. Executive Summary

The **Garaa Blockchain Credential Registry** is an immutable, decentralized anchor layer built for the Garaa identity verification and fraud prevention platform. It provides cryptographic proof of audit record integrity without exposing sensitive personal information to public ledgers.

A blockchain commitment does **not** claim that a physical document was authentic when issued; rather, it provides mathematical, non-repudiable proof that **the verification decision, audit findings, and risk scoring registered by an authorized Garaa node have remained untampered since registration**.

---

## 2. Zero-Knowledge & Privacy Architecture

### 2.1 The Core Privacy Principle
Public blockchains are permanent and transparent. **Under no circumstances does Garaa transmit or store Personally Identifiable Information (PII) on the blockchain.**

```
+-------------------------------------------------------------+
|                     FORBIDDEN ON-CHAIN                      |
|  - Aadhaar / PAN / Passport Numbers                         |
|  - Full Names & Fathers' Names                              |
|  - Dates of Birth / Gender                                  |
|  - Raw Document Images & Cropped Previews                   |
|  - Biometric Face Embeddings & Liveness Vectors             |
|  - Database Primary Keys or Private Internal URLs           |
+-------------------------------------------------------------+
```

### 2.2 Canonical Record Hashing Specification (`GARAA-CS-1.0`)
To bridge off-chain audit logs with on-chain commitments, Garaa implements deterministic canonicalization:

1. **Permitted Fields Selection**:
   Only eight non-sensitive metadata fields are included:
   - `caseId`: The public verification case reference (e.g. `VR-2026-8419`).
   - `credentialId`: The unique Garaa Credential ID (e.g. `GAR-7F2A-8B10-C34E`).
   - `documentCategory`: General category identifier (`aadhaar`, `pan`, `driving_licence`, `voter_id`, `passport`).
   - `documentType`: Human-readable label (`Aadhaar Card`, `PAN Card`).
   - `issuer`: Identification of the signing engine node (`Garaa Security Verification Engine`).
   - `riskLevel`: Risk classification tier (`LOW`, `MEDIUM`, `HIGH`).
   - `timestamp`: UTC milliseconds epoch timestamp string.
   - `verificationStatus`: Final result (`VERIFIED`, `FAILED`, `NEEDS_REVIEW`).

2. **Lexicographical Key Sorting**:
   Fields are strictly ordered alphabetically by ASCII key names to eliminate serializer variance across languages and runtimes.

3. **Deterministic Serialization**:
   Zero insignificant whitespace:
   ```json
   {"caseId":"VR-2026-8419","credentialId":"GAR-7F2A-8B10-C34E","documentCategory":"aadhaar","documentType":"Aadhaar Card","issuer":"Garaa Security Verification Engine","riskLevel":"LOW","timestamp":"1776510000000","verificationStatus":"VERIFIED"}
   ```

4. **Cryptographic Commitment Generation**:
   The UTF-8 bytes are digested via SHA-256 into a 32-byte hash:
   $$\text{RecordHash} = \text{SHA-256}(\text{CanonicalJSON})$$
   $$\text{Solidity Input} = \text{bytes32}(\text{0x} \parallel \text{hex}(\text{RecordHash}))$$

---

## 3. Smart Contract Design (`GaraaCredentialRegistry.sol`)

### 3.1 State Storage Layout
```solidity
struct CredentialRecord {
    bytes32 recordHash;         // SHA-256 cryptographic commitment
    uint32 version;             // Incremental version tracking
    uint64 registeredAt;        // Block timestamp of initial registration
    uint64 updatedAt;           // Block timestamp of latest amendment
    bool isRevoked;             // Revocation flag
    uint64 revokedAt;           // Revocation timestamp (0 if active)
    string revocationReason;    // Formal audit justification
    address registrar;          // Authorized caller address
}
```

- `mapping(string => CredentialRecord) private _records`: Direct index by Credential ID.
- `mapping(bytes32 => string) private _hashToCredentialId`: Inverted index for duplicate hash detection.
- `mapping(address => bool) public isRegistrar`: Role-based access control whitelist.

### 3.2 Access Control & Role Separation
- **Owner (`onlyOwner`)**:
  - Deployer address.
  - Can grant (`addRegistrar`) or revoke (`removeRegistrar`) registrar privileges.
  - Can reassign contract ownership (`transferOwnership`).
- **Registrar (`onlyAuthorized`)**:
  - Authorized Garaa backend nodes and automated microservices.
  - Authorized to invoke `registerCredential`, `updateCredential`, and `revokeCredential`.
- **Public / Auditor (View only)**:
  - Any external verifier, enterprise partner, or legal auditor can invoke `verifyCredential`, `isRegistered`, or `getCredential`.

### 3.3 Lifecycle Operations

#### A. Registration (`registerCredential`)
1. Validates `0 < credentialId.length <= 64`.
2. Validates `recordHash != bytes32(0)`.
3. Verifies `credentialId` is not already registered.
4. Checks reverse index: prevents reusing an identical record hash across distinct credential IDs.
5. Emits `CredentialRegistered` event with indexed parameters for efficient block indexing.

#### B. Versioning & Amendments (`updateCredential`)
When an authorized human investigator amends a verification score:
1. Verifies the credential exists and is **not revoked**.
2. Verifies the new hash differs from the current hash.
3. Cleans previous hash reverse mapping and registers new commitment.
4. Increments `version` and updates `updatedAt`.
5. Emits `CredentialUpdated` event.

#### C. Revocation (`revokeCredential`)
If a document is subsequently discovered to have been obtained fraudulently:
1. Reverts if credential not found or already revoked.
2. Validates non-empty justification reason.
3. Sets `isRevoked = true`, `revokedAt = block.timestamp`, `revocationReason = reason`.
4. **Historical integrity preserved**: The original `recordHash`, `version`, and `registeredAt` timestamps remain intact on-chain for forensic auditing.
5. Emits `CredentialRevoked` event.

---

## 4. End-to-End Workflow Integration

```
[User / Scanner]
       │
       ▼ (Document Upload / Camera Capture)
[Garaa OCR & Forensic Engine]
       │
       ▼ (Verification Decision & Credential ID: GAR-XXXX)
[Garaa Canonicalizer]
       │  - Filters PII
       │  - Sorts keys lexicographically
       │  - Generates SHA-256 bytes32
       │
       ▼ (registerCredential)
[GaraaCredentialRegistry.sol] ───► Emits CredentialRegistered Event
       ▲
       │ (verifyCredential)
[Enterprise Auditor / UI]
       │
       ▼ (Truthful Status Resolution)
   - Integrity Confirmed
   - Integrity Mismatch
   - Revoked
   - Not Anchored
   - Unavailable
```

### 4.1 Truthful Status Taxonomy

| Status | Meaning & Criteria |
| :--- | :--- |
| **Not Anchored** | No blockchain transaction has been broadcast for this record yet. |
| **Pending** | Transaction submitted to the mempool, awaiting confirmation block. |
| **Integrity Confirmed** | Record is registered on-chain, not revoked, and recomputed SHA-256 matches stored commitment. |
| **Integrity Mismatch** | Record exists on-chain, but recomputed SHA-256 differs. Indication of off-chain tampering or modification! |
| **Revoked** | Credential was revoked on-chain by authorized registrar; displays revocation reason. |
| **Unavailable** | Blockchain RPC node or network connection could not be established. |
| **Failed** | Transaction reverted due to EVM rule violation. |

---

## 5. Security & Threat Analysis

1. **Information Leakage**: Zero PII on-chain prevents correlation attacks and protects user privacy under DPDP Act 2023 and GDPR.
2. **Pre-image Resistance**: SHA-256 provides 256 bits of cryptographic security against pre-image and second pre-image attacks.
3. **Sybil & Unauthorized Minting**: Strict access control prevents arbitrary parties from anchoring invalid credentials.
4. **Audit Trail Immutability**: Revocation does not delete state; events and timestamps remain perpetually queryable.
