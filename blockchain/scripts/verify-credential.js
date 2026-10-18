const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

/**
 * CANONICAL SERIALIZATION SPECIFICATION (GARAA-CS-1.0)
 * ====================================================
 * Rules:
 * 1. ONLY non-PII reference fields are accepted:
 *    - caseId
 *    - credentialId
 *    - documentCategory
 *    - documentType
 *    - issuer
 *    - riskLevel
 *    - timestamp
 *    - verificationStatus
 *
 * 2. ALL sensitive data (names, identification numbers, addresses, DOBs,
 *    photographs, biometric templates, raw OCR buffers) are EXCLUDED.
 *
 * 3. Keys are sorted lexicographically (ASCII order).
 *
 * 4. JSON stringification is performed with zero insignificant whitespace.
 *
 * 5. Hash is produced via SHA-256 digest, returned as 0x-prefixed 64-character hex (bytes32).
 */
function canonicalizeRecord(record) {
  if (!record || typeof record !== "object") {
    throw new Error("Invalid record: expected non-null object");
  }

  const allowedKeys = [
    "caseId",
    "credentialId",
    "documentCategory",
    "documentType",
    "issuer",
    "riskLevel",
    "timestamp",
    "verificationStatus"
  ];

  const canonicalObj = {};
  for (const key of allowedKeys.sort()) {
    canonicalObj[key] = record[key] !== undefined ? String(record[key]) : "";
  }

  const canonicalJson = JSON.stringify(canonicalObj);
  const hashHex = crypto.createHash("sha256").update(canonicalJson, "utf8").digest("hex");
  const bytes32Hash = "0x" + hashHex;

  return {
    canonicalObj,
    canonicalJson,
    bytes32Hash
  };
}

/**
 * Recalculate and verify record against a known commitment or on-chain contract.
 */
async function verifyRecordHash(record, expectedHash, contractInstance = null) {
  const { canonicalJson, bytes32Hash } = canonicalizeRecord(record);
  const matchesExpected = expectedHash ? bytes32Hash.toLowerCase() === expectedHash.toLowerCase() : null;

  let onChainResult = null;
  if (contractInstance && record.credentialId) {
    try {
      const res = await contractInstance.verifyCredential(record.credentialId, bytes32Hash);
      onChainResult = {
        isValid: res[0],
        isRevoked: res[1],
        version: Number(res[2]),
        registeredAt: new Date(Number(res[3]) * 1000).toISOString(),
        updatedAt: new Date(Number(res[4]) * 1000).toISOString()
      };
    } catch (err) {
      onChainResult = { error: err.message };
    }
  }

  let status = "Not Anchored";
  if (onChainResult) {
    if (onChainResult.error) {
      status = "Unavailable";
    } else if (onChainResult.isRevoked) {
      status = "Revoked";
    } else if (onChainResult.isValid) {
      status = "Integrity Confirmed";
    } else {
      status = "Integrity Mismatch";
    }
  } else if (expectedHash) {
    status = matchesExpected ? "Integrity Confirmed" : "Integrity Mismatch";
  }

  return {
    credentialId: record.credentialId,
    status,
    computedHash: bytes32Hash,
    expectedHash: expectedHash || null,
    canonicalJson,
    onChainResult
  };
}

// CLI Execution Support
async function main() {
  console.log("==================================================");
  console.log("  Garaa Credential Commitment Verifier");
  console.log("==================================================");

  // Sample Canonical Record (Zero PII)
  const sampleRecord = {
    caseId: "VR-2026-8419",
    credentialId: "GAR-7F2A-8B10-C34E",
    documentCategory: "aadhaar",
    documentType: "Aadhaar Card",
    issuer: "Garaa Security Verification Engine",
    riskLevel: "LOW",
    timestamp: "1776510000000",
    verificationStatus: "VERIFIED"
  };

  console.log("\n1. Sample Input Record (Non-PII only):");
  console.log(JSON.stringify(sampleRecord, null, 2));

  const { canonicalJson, bytes32Hash } = canonicalizeRecord(sampleRecord);
  console.log("\n2. Canonical Form (Lexicographically ordered JSON):");
  console.log(canonicalJson);

  console.log("\n3. SHA-256 Digest (bytes32):");
  console.log(bytes32Hash);

  // Test Verification
  const verification = await verifyRecordHash(sampleRecord, bytes32Hash);
  console.log("\n4. Verification Status:");
  console.log(`   Status:       ${verification.status}`);
  console.log(`   Hash Matches: ${verification.computedHash === verification.expectedHash}`);

  // Test Tamper Detection
  const tamperedRecord = { ...sampleRecord, verificationStatus: "FAILED" };
  const tamperedCheck = await verifyRecordHash(tamperedRecord, bytes32Hash);
  console.log("\n5. Tamper Detection Test (verificationStatus modified):");
  console.log(`   Tampered Hash: ${tamperedCheck.computedHash}`);
  console.log(`   Expected Hash: ${tamperedCheck.expectedHash}`);
  console.log(`   Result Status: ${tamperedCheck.status}`);
  console.log("==================================================");
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  canonicalizeRecord,
  verifyRecordHash
};
