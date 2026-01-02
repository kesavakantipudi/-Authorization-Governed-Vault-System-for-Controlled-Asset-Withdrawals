// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title AuthorizationManager
 * @dev Manages withdrawal authorization validation and replay attack prevention
 * 
 * This contract:
 * - Validates authorization authenticity using deterministic message hashing
 * - Prevents authorization reuse (one-time use per authorization)
 * - Binds authorizations to vault instance, network, recipient, and amount
 * - Only allows the vault contract to initiate withdrawals
 */
contract AuthorizationManager {
    
    // ============ State Variables ============
    
    /// @dev Address of the vault contract that can call this manager
    address private vaultAddress;
    
    /// @dev Stores authorization IDs that have been consumed
    /// @notice Maps authorizationId => true if consumed, false otherwise
    mapping(bytes32 => bool) public consumedAuthorizations;
    
    /// @dev Owner/signer who generates off-chain authorizations
    address public authorizationSigner;
    
    /// @dev Tracks if contract has been initialized
    bool private initialized;
    
    // ============ Events ============
    
    /// @dev Emitted when contract is initialized
    event Initialized(address indexed vaultAddress, address indexed signerAddress);
    
    /// @dev Emitted when an authorization is validated and consumed
    event AuthorizationConsumed(
        bytes32 indexed authorizationId,
        address indexed vault,
        address indexed recipient,
        uint256 amount
    );
    
    /// @dev Emitted when authorization verification fails
    event AuthorizationRejected(
        bytes32 indexed authorizationId,
        string reason
    );
    
    // ============ Modifiers ============
    
    /// @dev Ensures only the vault can call authorization functions
    modifier onlyVault() {
        require(msg.sender == vaultAddress, "AuthorizationManager: Only vault can verify");
        _;
    }
    
    /// @dev Ensures initialization is called only once
    modifier initializeOnce() {
        require(!initialized, "AuthorizationManager: Already initialized");
        initialized = true;
        _;
    }
    
    // ============ Initialization ============
    
    /**
     * @dev Initializes the AuthorizationManager with vault address and signer
     * @param _vaultAddress Address of the vault contract
     * @param _signerAddress Address that generates authorizations (off-chain)
     * 
     * Requirements:
     * - Can only be called once
     * - Both addresses must be non-zero
     */
    function initialize(
        address _vaultAddress,
        address _signerAddress
    ) external initializeOnce {
        require(_vaultAddress != address(0), "AuthorizationManager: Invalid vault address");
        require(_signerAddress != address(0), "AuthorizationManager: Invalid signer address");
        
        vaultAddress = _vaultAddress;
        authorizationSigner = _signerAddress;
        
        emit Initialized(_vaultAddress, _signerAddress);
    }
    
    // ============ Core Functions ============
    
    /**
     * @dev Verifies an authorization and marks it as consumed
     * @param recipient Address that receives the withdrawn funds
     * @param amount Amount to withdraw
     * @param authorizationId Unique identifier for this authorization
     * @param signature Signed authorization data by the signer
     * @return True if authorization is valid and consumed, false otherwise
     * 
     * This function:
     * 1. Validates that the authorization hasn't been used before
     * 2. Recovers the signer from the signature
     * 3. Verifies the signer matches authorizationSigner
     * 4. Marks the authorization as consumed to prevent replay
     * 5. Emits appropriate events
     * 
     * Requirements:
     * - Only the vault can call this function
     * - Authorization must not have been consumed before
     * - Signature must be valid and from authorizationSigner
     */
    function verifyAuthorization(
        address recipient,
        uint256 amount,
        bytes32 authorizationId,
        bytes calldata signature
    ) external onlyVault returns (bool) {
        
        // Check if authorization has already been used
        if (consumedAuthorizations[authorizationId]) {
            emit AuthorizationRejected(authorizationId, "Authorization already consumed");
            return false;
        }
        
        // Reconstruct the message hash that was signed
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                vaultAddress,
                block.chainid,
                recipient,
                amount,
                authorizationId
            )
        );
        
        // Compute the hash with Ethereum prefix (for Web3.js/ethers.js signatures)
        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked(
                "\x19Ethereum Signed Message:\n32",
                messageHash
            )
        );
        
        // Recover the signer from the signature
        address recoveredSigner = recoverSigner(ethSignedMessageHash, signature);
        
        // Verify the signer is the authorized signer
        if (recoveredSigner != authorizationSigner) {
            emit AuthorizationRejected(authorizationId, "Invalid signature");
            return false;
        }
        
        // Mark authorization as consumed BEFORE any state changes external to this contract
        consumedAuthorizations[authorizationId] = true;
        
        emit AuthorizationConsumed(authorizationId, vaultAddress, recipient, amount);
        
        return true;
    }
    
    /**
     * @dev Recovers the signer address from a signature
     * @param messageHash The hash of the message that was signed
     * @param signature The signature bytes (v, r, s)
     * @return The address that signed the message
     */
    function recoverSigner(
        bytes32 messageHash,
        bytes calldata signature
    ) internal pure returns (address) {
        // Signature should be 65 bytes: 32 bytes r + 32 bytes s + 1 byte v
        require(signature.length == 65, "AuthorizationManager: Invalid signature length");
        
        // Extract components
        bytes32 r;
        bytes32 s;
        uint8 v;
        
        assembly {
            // Load the first 32 bytes (skip the first 4 bytes which is the calldata offset)
            r := calldataload(add(signature.offset, 0x00))
            s := calldataload(add(signature.offset, 0x20))
            v := byte(0, calldataload(add(signature.offset, 0x40)))
        }
        
        // Adjust v if needed (should be 27 or 28)
        if (v < 27) {
            v += 27;
        }
        
        require(v == 27 || v == 28, "AuthorizationManager: Invalid signature v value");
        
        // Use ecrecover to get the signer
        address recoveredAddress = ecrecover(messageHash, v, r, s);
        require(recoveredAddress != address(0), "AuthorizationManager: Invalid signature");
        
        return recoveredAddress;
    }
    
    /**
     * @dev Checks if an authorization has been consumed
     * @param authorizationId The authorization ID to check
     * @return True if the authorization has been consumed, false otherwise
     */
    function isAuthorizationConsumed(bytes32 authorizationId) 
        external 
        view 
        returns (bool) 
    {
        return consumedAuthorizations[authorizationId];
    }
    
    /**
     * @dev Returns the vault address
     * @return The address of the vault contract
     */
    function getVaultAddress() external view returns (address) {
        return vaultAddress;
    }
    
    /**
     * @dev Returns the signer address
     * @return The address of the authorization signer
     */
    function getSignerAddress() external view returns (address) {
        return authorizationSigner;
    }
}
