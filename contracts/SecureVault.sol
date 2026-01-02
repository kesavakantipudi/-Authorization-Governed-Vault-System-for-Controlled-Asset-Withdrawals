// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AuthorizationManager.sol";

/**
 * @title SecureVault
 * @dev Secure vault contract that holds funds and executes withdrawals only after authorization
 * 
 * This contract:
 * - Accepts deposits from any address
 * - Tracks user balances
 * - Executes withdrawals only with valid authorization from AuthorizationManager
 * - Updates state before transferring funds (checks-effects-interactions pattern)
 * - Prevents reentrancy through state updates before external calls
 */
contract SecureVault {
    
    // ============ State Variables ============
    
    /// @dev Reference to the AuthorizationManager contract
    AuthorizationManager public authorizationManager;
    
    /// @dev Maps user address to their balance in the vault
    mapping(address => uint256) public balances;
    
    /// @dev Total funds held in the vault
    uint256 public totalBalance;
    
    /// @dev Tracks if contract has been initialized
    bool private initialized;
    
    // ============ Events ============
    
    /// @dev Emitted when contract is initialized
    event Initialized(address indexed authorizationManager);
    
    /// @dev Emitted when funds are deposited
    event Deposit(
        address indexed depositor,
        uint256 amount,
        uint256 newBalance,
        uint256 timestamp
    );
    
    /// @dev Emitted when funds are withdrawn
    event Withdrawal(
        address indexed recipient,
        uint256 amount,
        bytes32 indexed authorizationId,
        uint256 timestamp
    );
    
    /// @dev Emitted when withdrawal fails
    event WithdrawalFailed(
        address indexed recipient,
        uint256 amount,
        bytes32 indexed authorizationId,
        string reason
    );
    
    /// @dev Emitted when authorization check fails
    event AuthorizationCheckFailed(
        bytes32 indexed authorizationId,
        string reason
    );
    
    // ============ Modifiers ============
    
    /// @dev Ensures the contract has been initialized
    modifier requireInitialized() {
        require(initialized, "SecureVault: Not initialized");
        _;
    }
    
    /// @dev Ensures initialization is called only once
    modifier initializeOnce() {
        require(!initialized, "SecureVault: Already initialized");
        initialized = true;
        _;
    }
    
    // ============ Initialization ============
    
    /**
     * @dev Initializes the vault with the AuthorizationManager address
     * @param _authorizationManagerAddress Address of the deployed AuthorizationManager
     * 
     * Requirements:
     * - Can only be called once
     * - _authorizationManagerAddress must not be zero
     */
    function initialize(address _authorizationManagerAddress) 
        external 
        initializeOnce 
    {
        require(
            _authorizationManagerAddress != address(0),
            "SecureVault: Invalid AuthorizationManager address"
        );
        
        authorizationManager = AuthorizationManager(_authorizationManagerAddress);
        
        emit Initialized(_authorizationManagerAddress);
    }
    
    // ============ Deposit Functions ============
    
    /**
     * @dev Allows anyone to deposit native currency into the vault
     * 
     * This function:
     * 1. Accepts Ether sent to the contract
     * 2. Updates the depositor's balance
     * 3. Updates total vault balance
     * 4. Emits a deposit event
     */
    receive() external payable requireInitialized {
        _deposit(msg.sender, msg.value);
    }
    
    /**
     * @dev Explicit deposit function for clarity
     * 
     * Requirements:
     * - Must include ether in the transaction
     */
    function deposit() external payable requireInitialized {
        require(msg.value > 0, "SecureVault: Deposit amount must be greater than 0");
        _deposit(msg.sender, msg.value);
    }
    
    /**
     * @dev Internal deposit logic
     * @param depositor Address making the deposit
     * @param amount Amount being deposited
     */
    function _deposit(address depositor, uint256 amount) internal {
        require(amount > 0, "SecureVault: Amount must be greater than 0");
        
        // Update user balance
        balances[depositor] += amount;
        
        // Update total balance
        totalBalance += amount;
        
        emit Deposit(depositor, amount, balances[depositor], block.timestamp);
    }
    
    // ============ Withdrawal Functions ============
    
    /**
     * @dev Executes a withdrawal with authorization
     * @param recipient Address to receive the withdrawn funds
     * @param amount Amount to withdraw
     * @param authorizationId Unique identifier for the authorization
     * @param signature Signed authorization data
     * 
     * This function:
     * 1. Verifies authorization through AuthorizationManager
     * 2. Checks vault has sufficient balance
     * 3. Updates state before transferring funds (CEI pattern)
     * 4. Transfers funds to recipient
     * 5. Emits withdrawal event on success or failure
     * 
     * Requirements:
     * - Authorization must be valid and not consumed
     * - Vault must have sufficient funds
     * - Transfer must succeed
     */
    function withdraw(
        address payable recipient,
        uint256 amount,
        bytes32 authorizationId,
        bytes calldata signature
    ) external requireInitialized {
        
        require(recipient != address(0), "SecureVault: Invalid recipient address");
        require(amount > 0, "SecureVault: Withdrawal amount must be greater than 0");
        require(amount <= totalBalance, "SecureVault: Insufficient vault balance");
        
        // Step 1: Verify authorization through AuthorizationManager
        bool isAuthorized = authorizationManager.verifyAuthorization(
            recipient,
            amount,
            authorizationId,
            signature
        );
        
        if (!isAuthorized) {
            emit AuthorizationCheckFailed(authorizationId, "Authorization verification failed");
            revert("SecureVault: Authorization verification failed");
        }
        
        // Step 2: Update state BEFORE transferring funds (Checks-Effects-Interactions pattern)
        // This prevents reentrancy and ensures state consistency
        
        // Decrease total balance
        totalBalance -= amount;
        
        // Note: We don't track individual recipient balances for withdrawals,
        // as the funds are leaving the vault. If needed, you could add a
        // withdraw tracking mechanism here.
        
        // Step 3: Transfer funds
        (bool success, ) = recipient.call{value: amount}("");
        
        if (!success) {
            // Restore state if transfer failed
            totalBalance += amount;
            emit WithdrawalFailed(recipient, amount, authorizationId, "Transfer failed");
            revert("SecureVault: ETH transfer failed");
        }
        
        // Step 4: Emit success event after successful transfer
        emit Withdrawal(recipient, amount, authorizationId, block.timestamp);
    }
    
    // ============ View Functions ============
    
    /**
     * @dev Returns the balance of a specific address
     * @param account Address to check
     * @return The balance of the account
     */
    function getBalance(address account) external view returns (uint256) {
        return balances[account];
    }
    
    /**
     * @dev Returns the total balance in the vault
     * @return Total balance
     */
    function getTotalBalance() external view returns (uint256) {
        return totalBalance;
    }
    
    /**
     * @dev Returns the vault's Ether balance (should match totalBalance)
     * @return Vault's Ether balance
     */
    function getVaultBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Returns the AuthorizationManager address
     * @return Address of AuthorizationManager
     */
    function getAuthorizationManager() external view returns (address) {
        return address(authorizationManager);
    }
}
