// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title GaraaCredentialRegistry
 * @dev High-security, privacy-preserving credential registry smart contract for Garaa.
 * Anchors cryptographic commitments (SHA-256 canonical record hashes) bound to Garaa Credential IDs.
 *
 * ZERO-KNOWLEDGE / PRIVACY PRINCIPLE:
 * Sensitive Personal Information (PII) such as Aadhaar numbers, PAN numbers, names,
 * dates of birth, biometric face embeddings, raw document images, and PDF bytes are
 * NEVER transmitted or stored on this contract or the blockchain.
 *
 * Only deterministic cryptographic digests (bytes32) of canonicalized non-sensitive audit
 * structures are anchored to guarantee tamper-evidence and audit trail integrity.
 */
contract GaraaCredentialRegistry {
    // --- Data Types ---

    struct CredentialRecord {
        bytes32 recordHash;         // SHA-256 cryptographic digest of canonical verification record
        uint32 version;             // Monotonically increasing version count
        uint64 registeredAt;        // Unix timestamp (seconds) when initially anchored
        uint64 updatedAt;           // Unix timestamp (seconds) of latest version update
        bool isRevoked;             // Revocation flag
        uint64 revokedAt;           // Unix timestamp (seconds) when revoked (0 if active)
        string revocationReason;    // Formal reason provided for audit trail
        address registrar;          // Authorized address that performed the action
    }

    // --- State Variables ---

    address public owner;
    mapping(address => bool) public isRegistrar;

    // Registry mappings
    mapping(string => CredentialRecord) private _records;
    mapping(bytes32 => string) private _hashToCredentialId;

    // Registry metrics
    uint256 public totalCredentialsRegistered;
    uint256 public totalCredentialsRevoked;

    // --- Custom Errors ---

    error UnauthorizedCaller(address caller);
    error InvalidCredentialId();
    error InvalidRecordHash();
    error EmptyRevocationReason();
    error CredentialAlreadyRegistered(string credentialId);
    error RecordHashAlreadyRegistered(bytes32 recordHash, string existingCredentialId);
    error CredentialNotFound(string credentialId);
    error CredentialIsRevoked(string credentialId);
    error CredentialAlreadyRevoked(string credentialId);
    error RecordHashUnchanged();
    error ZeroAddress();

    // --- Events ---

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event RegistrarAdded(address indexed registrar, address indexed addedBy);
    event RegistrarRemoved(address indexed registrar, address indexed removedBy);

    event CredentialRegistered(
        string indexed credentialIdIndexed,
        string credentialId,
        bytes32 indexed recordHash,
        address indexed registrar,
        uint64 registeredAt
    );

    event CredentialUpdated(
        string indexed credentialIdIndexed,
        string credentialId,
        bytes32 indexed newRecordHash,
        uint32 newVersion,
        address indexed registrar,
        uint64 updatedAt
    );

    event CredentialRevoked(
        string indexed credentialIdIndexed,
        string credentialId,
        string reason,
        address indexed revokedBy,
        uint64 revokedAt
    );

    // --- Modifiers ---

    modifier onlyOwner() {
        if (msg.sender != owner) {
            revert UnauthorizedCaller(msg.sender);
        }
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != owner && !isRegistrar[msg.sender]) {
            revert UnauthorizedCaller(msg.sender);
        }
        _;
    }

    // --- Constructor ---

    constructor() {
        owner = msg.sender;
        isRegistrar[msg.sender] = true;
        emit OwnershipTransferred(address(0), msg.sender);
        emit RegistrarAdded(msg.sender, msg.sender);
    }

    // --- Access Control Functions ---

    /**
     * @notice Transfer contract ownership to a new administrator address.
     * @param newOwner Address of the new administrator.
     */
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) {
            revert ZeroAddress();
        }
        address prev = owner;
        owner = newOwner;
        emit OwnershipTransferred(prev, newOwner);
    }

    /**
     * @notice Authorize an account to act as a verified Garaa registrar.
     * @param registrar Address to be granted registrar privileges.
     */
    function addRegistrar(address registrar) external onlyOwner {
        if (registrar == address(0)) {
            revert ZeroAddress();
        }
        isRegistrar[registrar] = true;
        emit RegistrarAdded(registrar, msg.sender);
    }

    /**
     * @notice Revoke registrar privileges from an account.
     * @param registrar Address whose privileges are to be removed.
     */
    function removeRegistrar(address registrar) external onlyOwner {
        if (registrar == address(0)) {
            revert ZeroAddress();
        }
        isRegistrar[registrar] = false;
        emit RegistrarRemoved(registrar, msg.sender);
    }

    // --- Primary Registry Operations ---

    /**
     * @notice Register a newly issued credential commitment on-chain.
     * @param credentialId Unique Garaa credential identifier (e.g. "GAR-XXXX-XXXX-XXXX").
     * @param recordHash SHA-256 digest (bytes32) of the canonical non-PII verification payload.
     */
    function registerCredential(
        string calldata credentialId,
        bytes32 recordHash
    ) external onlyAuthorized {
        if (bytes(credentialId).length == 0 || bytes(credentialId).length > 64) {
            revert InvalidCredentialId();
        }
        if (recordHash == bytes32(0)) {
            revert InvalidRecordHash();
        }
        if (_records[credentialId].registeredAt > 0) {
            revert CredentialAlreadyRegistered(credentialId);
        }

        string memory existing = _hashToCredentialId[recordHash];
        if (bytes(existing).length > 0) {
            revert RecordHashAlreadyRegistered(recordHash, existing);
        }

        uint64 currentTime = uint64(block.timestamp);

        _records[credentialId] = CredentialRecord({
            recordHash: recordHash,
            version: 1,
            registeredAt: currentTime,
            updatedAt: currentTime,
            isRevoked: false,
            revokedAt: 0,
            revocationReason: "",
            registrar: msg.sender
        });

        _hashToCredentialId[recordHash] = credentialId;
        totalCredentialsRegistered++;

        emit CredentialRegistered(credentialId, credentialId, recordHash, msg.sender, currentTime);
    }

    /**
     * @notice Update an existing credential commitment when verified details are amended.
     * @param credentialId Unique Garaa credential identifier.
     * @param newRecordHash New SHA-256 digest (bytes32) of the updated canonical record.
     */
    function updateCredential(
        string calldata credentialId,
        bytes32 newRecordHash
    ) external onlyAuthorized {
        if (bytes(credentialId).length == 0) {
            revert InvalidCredentialId();
        }
        if (newRecordHash == bytes32(0)) {
            revert InvalidRecordHash();
        }

        CredentialRecord storage rec = _records[credentialId];
        if (rec.registeredAt == 0) {
            revert CredentialNotFound(credentialId);
        }
        if (rec.isRevoked) {
            revert CredentialIsRevoked(credentialId);
        }
        if (newRecordHash == rec.recordHash) {
            revert RecordHashUnchanged();
        }

        string memory existingForNew = _hashToCredentialId[newRecordHash];
        if (bytes(existingForNew).length > 0 && keccak256(bytes(existingForNew)) != keccak256(bytes(credentialId))) {
            revert RecordHashAlreadyRegistered(newRecordHash, existingForNew);
        }

        // Clean previous hash index and set new one
        delete _hashToCredentialId[rec.recordHash];
        _hashToCredentialId[newRecordHash] = credentialId;

        uint64 currentTime = uint64(block.timestamp);
        rec.recordHash = newRecordHash;
        rec.version += 1;
        rec.updatedAt = currentTime;
        rec.registrar = msg.sender;

        emit CredentialUpdated(credentialId, credentialId, newRecordHash, rec.version, msg.sender, currentTime);
    }

    /**
     * @notice Revoke a credential while preserving historical integrity and immutable audit trail.
     * @param credentialId Unique Garaa credential identifier.
     * @param reason Mandatory reason explaining why the credential was revoked.
     */
    function revokeCredential(
        string calldata credentialId,
        string calldata reason
    ) external onlyAuthorized {
        if (bytes(credentialId).length == 0) {
            revert InvalidCredentialId();
        }
        if (bytes(reason).length == 0) {
            revert EmptyRevocationReason();
        }

        CredentialRecord storage rec = _records[credentialId];
        if (rec.registeredAt == 0) {
            revert CredentialNotFound(credentialId);
        }
        if (rec.isRevoked) {
            revert CredentialAlreadyRevoked(credentialId);
        }

        uint64 currentTime = uint64(block.timestamp);
        rec.isRevoked = true;
        rec.revokedAt = currentTime;
        rec.revocationReason = reason;

        totalCredentialsRevoked++;

        emit CredentialRevoked(credentialId, credentialId, reason, msg.sender, currentTime);
    }

    // --- Query & Verification Functions ---

    /**
     * @notice Check whether a given Credential ID has been registered.
     * @param credentialId Unique Garaa credential identifier.
     */
    function isRegistered(string calldata credentialId) external view returns (bool) {
        return _records[credentialId].registeredAt > 0;
    }

    /**
     * @notice Fetch the full record structure for an anchored credential.
     * @param credentialId Unique Garaa credential identifier.
     */
    function getCredential(string calldata credentialId) external view returns (CredentialRecord memory) {
        CredentialRecord memory rec = _records[credentialId];
        if (rec.registeredAt == 0) {
            revert CredentialNotFound(credentialId);
        }
        return rec;
    }

    /**
     * @notice Reverse lookup to find the Credential ID associated with a record hash.
     * @param recordHash SHA-256 commitment digest.
     */
    function getCredentialByHash(bytes32 recordHash) external view returns (string memory credentialId, bool exists) {
        string memory credId = _hashToCredentialId[recordHash];
        return (credId, bytes(credId).length > 0);
    }

    /**
     * @notice Verify a computed local canonical record hash against the immutable on-chain commitment.
     * @param credentialId Unique Garaa credential identifier.
     * @param computedHash SHA-256 digest of locally computed canonical record.
     * @return isValid True if registered, not revoked, and computedHash matches stored commitment exactly.
     * @return isRevoked True if the credential was explicitly revoked.
     * @return version Current record version number.
     * @return registeredAt Unix timestamp of initial registration.
     * @return updatedAt Unix timestamp of latest update.
     */
    function verifyCredential(
        string calldata credentialId,
        bytes32 computedHash
    ) external view returns (
        bool isValid,
        bool isRevoked,
        uint32 version,
        uint64 registeredAt,
        uint64 updatedAt
    ) {
        CredentialRecord memory rec = _records[credentialId];
        if (rec.registeredAt == 0) {
            return (false, false, 0, 0, 0);
        }

        bool matchIntegrity = (rec.recordHash == computedHash);
        bool valid = matchIntegrity && !rec.isRevoked;

        return (
            valid,
            rec.isRevoked,
            rec.version,
            rec.registeredAt,
            rec.updatedAt
        );
    }
}
