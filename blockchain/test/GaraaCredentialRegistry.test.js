const { expect } = require("chai");
const { ethers } = require("hardhat");
const crypto = require("crypto");

describe("GaraaCredentialRegistry Smart Contract Test Suite", function () {
  let registry;
  let owner;
  let registrar1;
  let registrar2;
  let unauthorizedUser;

  // Helper to generate a dummy bytes32 hash
  function generateDummyHash(text = "sample-record") {
    const hex = crypto.createHash("sha256").update(text).digest("hex");
    return "0x" + hex;
  }

  beforeEach(async function () {
    [owner, registrar1, registrar2, unauthorizedUser] = await ethers.getSigners();

    const RegistryFactory = await ethers.getContractFactory("GaraaCredentialRegistry");
    registry = await RegistryFactory.deploy();
    await registry.waitForDeployment();
  });

  describe("1. Deployment & Initialization", function () {
    it("should set deployer as contract owner", async function () {
      expect(await registry.owner()).to.equal(owner.address);
    });

    it("should automatically authorize deployer as registrar", async function () {
      expect(await registry.isRegistrar(owner.address)).to.be.true;
    });

    it("should initialize metrics to zero", async function () {
      expect(await registry.totalCredentialsRegistered()).to.equal(0);
      expect(await registry.totalCredentialsRevoked()).to.equal(0);
    });
  });

  describe("2. Access Control & Registrar Management", function () {
    it("should allow owner to add a new registrar", async function () {
      await expect(registry.connect(owner).addRegistrar(registrar1.address))
        .to.emit(registry, "RegistrarAdded")
        .withArgs(registrar1.address, owner.address);

      expect(await registry.isRegistrar(registrar1.address)).to.be.true;
    });

    it("should allow owner to remove a registrar", async function () {
      await registry.connect(owner).addRegistrar(registrar1.address);
      expect(await registry.isRegistrar(registrar1.address)).to.be.true;

      await expect(registry.connect(owner).removeRegistrar(registrar1.address))
        .to.emit(registry, "RegistrarRemoved")
        .withArgs(registrar1.address, owner.address);

      expect(await registry.isRegistrar(registrar1.address)).to.be.false;
    });

    it("should prevent non-owners from adding registrars", async function () {
      await expect(
        registry.connect(unauthorizedUser).addRegistrar(registrar2.address)
      ).to.be.revertedWithCustomError(registry, "UnauthorizedCaller");
    });

    it("should allow owner to transfer ownership", async function () {
      await expect(registry.connect(owner).transferOwnership(registrar1.address))
        .to.emit(registry, "OwnershipTransferred")
        .withArgs(owner.address, registrar1.address);

      expect(await registry.owner()).to.equal(registrar1.address);
    });
  });

  describe("3. Credential Registration", function () {
    const credId = "GAR-4A9B-10F3-7C8D";
    const recordHash = generateDummyHash("record-1");

    it("should allow owner to register a credential", async function () {
      const tx = await registry.connect(owner).registerCredential(credId, recordHash);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(registry, "CredentialRegistered")
        .withArgs(credId, credId, recordHash, owner.address, block.timestamp);

      expect(await registry.isRegistered(credId)).to.be.true;
      expect(await registry.totalCredentialsRegistered()).to.equal(1);
    });

    it("should allow authorized registrar to register a credential", async function () {
      await registry.connect(owner).addRegistrar(registrar1.address);

      await expect(registry.connect(registrar1).registerCredential(credId, recordHash))
        .to.emit(registry, "CredentialRegistered");

      const rec = await registry.getCredential(credId);
      expect(rec.recordHash).to.equal(recordHash);
      expect(rec.version).to.equal(1);
      expect(rec.registrar).to.equal(registrar1.address);
      expect(rec.isRevoked).to.be.false;
    });

    it("should reject registration from unauthorized caller", async function () {
      await expect(
        registry.connect(unauthorizedUser).registerCredential(credId, recordHash)
      ).to.be.revertedWithCustomError(registry, "UnauthorizedCaller");
    });

    it("should reject empty credential ID", async function () {
      await expect(
        registry.connect(owner).registerCredential("", recordHash)
      ).to.be.revertedWithCustomError(registry, "InvalidCredentialId");
    });

    it("should reject zero record hash", async function () {
      await expect(
        registry.connect(owner).registerCredential(credId, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(registry, "InvalidRecordHash");
    });

    it("should reject duplicate credential ID registration", async function () {
      await registry.connect(owner).registerCredential(credId, recordHash);

      const differentHash = generateDummyHash("different-record");
      await expect(
        registry.connect(owner).registerCredential(credId, differentHash)
      ).to.be.revertedWithCustomError(registry, "CredentialAlreadyRegistered")
       .withArgs(credId);
    });

    it("should reject duplicate record hash across different credentials", async function () {
      await registry.connect(owner).registerCredential(credId, recordHash);

      const otherCredId = "GAR-9999-8888-7777";
      await expect(
        registry.connect(owner).registerCredential(otherCredId, recordHash)
      ).to.be.revertedWithCustomError(registry, "RecordHashAlreadyRegistered")
       .withArgs(recordHash, credId);
    });
  });

  describe("4. Credential Updates & Versioning", function () {
    const credId = "GAR-1122-3344-5566";
    const initialHash = generateDummyHash("initial-v1");
    const updatedHash = generateDummyHash("updated-v2");

    beforeEach(async function () {
      await registry.connect(owner).registerCredential(credId, initialHash);
    });

    it("should update credential hash and increment version", async function () {
      const tx = await registry.connect(owner).updateCredential(credId, updatedHash);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(registry, "CredentialUpdated")
        .withArgs(credId, credId, updatedHash, 2, owner.address, block.timestamp);

      const rec = await registry.getCredential(credId);
      expect(rec.recordHash).to.equal(updatedHash);
      expect(rec.version).to.equal(2);
      expect(rec.updatedAt).to.be.gte(rec.registeredAt);

      // Verify reverse lookup reflects updated hash
      const [resolvedId, exists] = await registry.getCredentialByHash(updatedHash);
      expect(exists).to.be.true;
      expect(resolvedId).to.equal(credId);

      // Previous hash should be cleared
      const [oldId, oldExists] = await registry.getCredentialByHash(initialHash);
      expect(oldExists).to.be.false;
      expect(oldId).to.equal("");
    });

    it("should revert if new hash is identical to existing hash", async function () {
      await expect(
        registry.connect(owner).updateCredential(credId, initialHash)
      ).to.be.revertedWithCustomError(registry, "RecordHashUnchanged");
    });

    it("should revert if credential does not exist", async function () {
      await expect(
        registry.connect(owner).updateCredential("GAR-NON-EXISTENT", updatedHash)
      ).to.be.revertedWithCustomError(registry, "CredentialNotFound");
    });
  });

  describe("5. Credential Revocation", function () {
    const credId = "GAR-REVOKE-TEST-001";
    const recordHash = generateDummyHash("revoke-test");
    const reason = "Court injunction notice #CJ-2026-901";

    beforeEach(async function () {
      await registry.connect(owner).registerCredential(credId, recordHash);
    });

    it("should revoke credential and retain immutable audit history", async function () {
      const tx = await registry.connect(owner).revokeCredential(credId, reason);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(registry, "CredentialRevoked")
        .withArgs(credId, credId, reason, owner.address, block.timestamp);

      const rec = await registry.getCredential(credId);
      expect(rec.isRevoked).to.be.true;
      expect(rec.revokedAt).to.be.gt(0);
      expect(rec.revocationReason).to.equal(reason);
      expect(rec.recordHash).to.equal(recordHash); // Commitment is still intact!
      expect(await registry.totalCredentialsRevoked()).to.equal(1);
    });

    it("should prevent updating a revoked credential", async function () {
      await registry.connect(owner).revokeCredential(credId, reason);

      const newHash = generateDummyHash("new-after-revoke");
      await expect(
        registry.connect(owner).updateCredential(credId, newHash)
      ).to.be.revertedWithCustomError(registry, "CredentialIsRevoked");
    });

    it("should prevent revoking an already revoked credential", async function () {
      await registry.connect(owner).revokeCredential(credId, reason);

      await expect(
        registry.connect(owner).revokeCredential(credId, "Second revoke attempt")
      ).to.be.revertedWithCustomError(registry, "CredentialAlreadyRevoked");
    });

    it("should reject revocation with empty reason", async function () {
      await expect(
        registry.connect(owner).revokeCredential(credId, "")
      ).to.be.revertedWithCustomError(registry, "EmptyRevocationReason");
    });
  });

  describe("6. On-Chain Verification (verifyCredential)", function () {
    const credId = "GAR-VERIFY-MATCH-01";
    const trueHash = generateDummyHash("true-record-data");
    const fakeHash = generateDummyHash("altered-record-data");

    beforeEach(async function () {
      await registry.connect(owner).registerCredential(credId, trueHash);
    });

    it("should return isValid = true when computed hash matches commitment", async function () {
      const result = await registry.verifyCredential(credId, trueHash);
      expect(result.isValid).to.be.true;
      expect(result.isRevoked).to.be.false;
      expect(result.version).to.equal(1);
      expect(result.registeredAt).to.be.gt(0);
    });

    it("should detect tampering: return isValid = false when computed hash differs", async function () {
      const result = await registry.verifyCredential(credId, fakeHash);
      expect(result.isValid).to.be.false;
      expect(result.isRevoked).to.be.false;
    });

    it("should return isValid = false, isRevoked = true when credential is revoked", async function () {
      await registry.connect(owner).revokeCredential(credId, "Compromised document source");

      const result = await registry.verifyCredential(credId, trueHash);
      expect(result.isValid).to.be.false;
      expect(result.isRevoked).to.be.true;
    });

    it("should return all false/zeros for non-existent credential", async function () {
      const result = await registry.verifyCredential("GAR-UNKNOWN", trueHash);
      expect(result.isValid).to.be.false;
      expect(result.isRevoked).to.be.false;
      expect(result.version).to.equal(0);
    });
  });
});
