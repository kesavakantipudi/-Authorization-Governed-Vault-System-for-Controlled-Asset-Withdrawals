# Authorization-Governed Vault System for Controlled Asset Withdrawals

A secure smart contract system that separates asset custody from permission validation across two on-chain contracts. This system demonstrates a production-grade approach to decentralized authorization with strict replay attack prevention.

## 📋 Table of Contents

- [System Overview](#system-overview)
- [Architecture](#architecture)
- [Key Features](#key-features)
- [Security Properties](#security-properties)
- [Installation](#installation)
- [Deployment](#deployment)
- [Usage](#usage)
- [Testing](#testing)
- [API Reference](#api-reference)
- [Known Limitations](#known-limitations)
- [Assumptions](#assumptions)

## 🏗️ System Overview

The Secure Vault System consists of two smart contracts working together:

1. **SecureVault**: Holds funds and executes withdrawals
2. **AuthorizationManager**: Validates permissions and prevents replay attacks

This separation of concerns follows the principle of **trust boundary splitting**, where:
- The vault contract focuses on asset management and accounting
- The authorization contract focuses on permission validation and state tracking
- Neither contract trusts the other; they communicate through well-defined interfaces

### Core Principle

**Withdrawals can ONLY occur when:**
1. A valid off-chain generated authorization is presented
2. The AuthorizationManager confirms the authorization is acceptable
3. The authorization has never been used before

## 🏛️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    User/Withdrawer                           │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ submit(amount, recipient, signature)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   SecureVault                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ • Holds pooled ETH                                   │   │
│  │ • Accepts deposits from any address                  │   │
│  │ • Tracks balances per depositor                      │   │
│  │ • Executes withdrawals after authorization           │   │
│  │ • Updates state before transfers (CEI pattern)       │   │
│  └──────────────────────────────────────────────────────┘   │
│                     │                                        │
│    verifyAuthorization(recipient, amount, id, sig)          │
│                     ▼                                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │     Calls AuthorizationManager                       │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
          ▲
          │ Returns true/false
          │
          ▼
┌─────────────────────────────────────────────────────────────┐
│              AuthorizationManager                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ • Validates signatures cryptographically             │   │
│  │ • Recovers signer and verifies authenticity          │   │
│  │ • Tracks consumed authorization IDs                  │   │
│  │ • Prevents authorization reuse (replay protection)   │   │
│  │ • Binds auth to: vault + network + recipient + amt  │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
          ▲
          │ Off-chain Authorization Generator
          │
          ▼
┌─────────────────────────────────────────────────────────────┐
│     Authorization Signer (Off-Chain Service)                │
│  • Validates business logic                                 │
│  • Generates deterministic message hashes                   │
│  • Signs with private key                                   │
│  • Provides signature to user                               │
└─────────────────────────────────────────────────────────────┘
```

## 🔐 Key Features

### 1. **Deposit Flexibility**
- Any address can deposit native blockchain currency (ETH)
- Multiple deposits per address are tracked correctly
- Instant deposit acknowledgment via events

### 2. **Authorization with Replay Protection**
- Each authorization is bound to:
  - Vault contract address
  - Network chain ID
  - Specific recipient address
  - Specific withdrawal amount
  - Unique authorization ID
- Authorization can only be used once
- Cryptographic signature verification ensures authenticity

### 3. **Withdrawal Execution**
- Requires valid authorization from AuthorizationManager
- Updates internal accounting before transferring funds
- Follows Checks-Effects-Interactions (CEI) pattern
- Prevents reentrancy attacks

### 4. **State Management**
- Atomic operations: either fully succeeds or fully reverts
- State updated before external calls
- Invariant: vault balance can never go negative
- Consistent tracking of balances across contract boundaries

### 5. **Events and Observability**
- All actions emit events for monitoring:
  - `Deposit`: When funds are deposited
  - `Withdrawal`: When funds are successfully withdrawn
  - `AuthorizationConsumed`: When authorization is used
  - `AuthorizationRejected`: When authorization fails
  - `WithdrawalFailed`: When withdrawal execution fails

## 🛡️ Security Properties

### Replay Attack Prevention

**Problem**: Same authorization used multiple times

**Solution**:
1. Each authorization has a unique ID (`bytes32`)
2. AuthorizationManager tracks consumed authorization IDs in a mapping
3. Before processing, checks if authorization ID has been used
4. Marks as consumed immediately after verification
5. Subsequent attempts with same ID are rejected

```solidity
// AuthorizationManager
mapping(bytes32 => bool) public consumedAuthorizations;

function verifyAuthorization(...) external onlyVault returns (bool) {
    if (consumedAuthorizations[authorizationId]) {
        return false; // Already used
    }
    
    // Validate signature...
    
    consumedAuthorizations[authorizationId] = true; // Mark as used
    return true;
}
```

### Message Construction and Binding

Authorizations are bound using deterministic hashing:

```solidity
bytes32 messageHash = keccak256(
    abi.encodePacked(
        vaultAddress,           // Bind to specific vault
        block.chainid,          // Bind to specific network
        recipient,              // Bind to specific recipient
        amount,                 // Bind to specific amount
        authorizationId         // Unique authorization identifier
    )
);
```

This ensures that altering ANY of these parameters invalidates the signature.

### Checks-Effects-Interactions Pattern

```solidity
function withdraw(...) external {
    // CHECKS: Validate inputs and authorization
    require(recipient != address(0));
    bool isAuthorized = authorizationManager.verifyAuthorization(...);
    require(isAuthorized);
    
    // EFFECTS: Update state
    totalBalance -= amount;
    
    // INTERACTIONS: External calls
    (bool success, ) = recipient.call{value: amount}("");
    require(success);
    
    emit Withdrawal(...);
}
```

### One-Time-Use Guarantee

Each authorization can be used exactly once:
1. Signature is verified
2. Authorization ID is checked if already consumed
3. Authorization ID is marked as consumed
4. Transfer is executed
5. Future attempts with same ID are rejected

## 📦 Installation

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Docker and Docker Compose (for containerized deployment)

### Setup

```bash
# Clone or download the repository
cd Authorization-Governed\ Vault\ System\ for\ Controlled\ Asset\ Withdrawals

# Install dependencies
npm install

# Compile contracts
npm run compile
```

## 🚀 Deployment

### Option 1: Local Hardhat Node

```bash
# Terminal 1: Start Hardhat node
npm run node

# Terminal 2: Deploy contracts
npm run deploy

# Output:
# AuthorizationManager: 0x...
# SecureVault: 0x...
# Signer: 0x...
```

### Option 2: Docker Compose (Recommended)

```bash
# Start local blockchain and deploy contracts
docker-compose up

# Output will show:
# AuthorizationManager deployed to: 0x...
# SecureVault deployed to: 0x...
# Deployment addresses saved to deployments/addresses.json
```

### Option 3: Manual Deployment

```javascript
// scripts/deploy.js
const authMgr = await AuthorizationManager.deploy();
const vault = await SecureVault.deploy();

await authMgr.initialize(vault.address, signerAddress);
await vault.initialize(authMgr.address);
```

## 💡 Usage

### Step 1: Deposit Funds

```javascript
const vaultAddress = "0x..."; // From deployment
const vault = await ethers.getContractAt("SecureVault", vaultAddress);

// Deposit 10 ETH
await vault.deposit({ value: ethers.parseEther("10") });
```

### Step 2: Generate Off-Chain Authorization

```javascript
// Off-chain signer generates authorization
const vaultAddress = "0x...";
const chainId = 31337; // Hardhat local
const recipient = "0x...";
const amount = ethers.parseEther("5");
const authId = ethers.id("unique-auth-id");

// Construct message hash (same as contract)
const messageHash = ethers.solidityPacked(
    ["address", "uint256", "address", "uint256", "bytes32"],
    [vaultAddress, chainId, recipient, amount, authId]
);

const hash = ethers.keccak256(messageHash);

// Sign the hash
const signature = await signer.signMessage(ethers.getBytes(hash));
// signature = "0x..."
```

### Step 3: Execute Withdrawal

```javascript
const vault = await ethers.getContractAt("SecureVault", vaultAddress);

// Withdraw with authorization
await vault.withdraw(recipient, amount, authId, signature);

// Check balance
const balance = await vault.getTotalBalance();
console.log("Remaining balance:", ethers.formatEther(balance));
```

### Complete Example

```javascript
const { ethers } = require("ethers");

async function authorizedWithdrawal() {
  // Setup
  const vaultAddress = "0x...";
  const authManagerAddress = "0x...";
  const signerPrivateKey = "0x...";
  
  const vault = await ethers.getContractAt("SecureVault", vaultAddress);
  const authManager = await ethers.getContractAt("AuthorizationManager", authManagerAddress);
  
  // Parameters
  const recipient = "0x...";
  const amount = ethers.parseEther("5");
  const authId = ethers.id("withdrawal-" + Date.now());
  const chainId = (await ethers.provider.getNetwork()).chainId;
  
  // Generate signature
  const signer = new ethers.Wallet(signerPrivateKey);
  const messageHash = ethers.solidityPacked(
    ["address", "uint256", "address", "uint256", "bytes32"],
    [vaultAddress, chainId, recipient, amount, authId]
  );
  const hash = ethers.keccak256(messageHash);
  const signature = await signer.signMessage(ethers.getBytes(hash));
  
  // Execute withdrawal
  const tx = await vault.withdraw(recipient, amount, authId, signature);
  const receipt = await tx.wait();
  
  console.log("Withdrawal successful!");
  console.log("Transaction:", receipt.transactionHash);
}
```

## 🧪 Testing

### Run All Tests

```bash
npm test
```

### Test Coverage

The test suite covers:

✅ **Initialization**
- One-time initialization enforcement
- Correct address binding

✅ **Deposits**
- Accepts deposits via receive() and deposit()
- Tracks balances correctly
- Updates total balance
- Rejects zero amounts

✅ **Authorization**
- Validates correct signatures
- Rejects invalid signatures
- Binds to specific amount
- Binds to specific recipient
- Marks as consumed

✅ **Withdrawals**
- Executes valid withdrawals
- Updates balances correctly
- Rejects invalid authorizations
- Rejects insufficient funds
- Rejects invalid recipients

✅ **Replay Attack Prevention**
- Prevents authorization reuse
- Marks consumed immediately
- Allows different authorization IDs

✅ **State Consistency**
- Maintains correct balances
- Prevents negative balances
- Verifies contract balance matches tracked balance

✅ **Access Control**
- Only vault can call authorization verification

✅ **Events**
- Emits correct events with correct data

### Run Specific Test Suite

```bash
# Tests for authorization
npx hardhat test tests/system.spec.js --grep "Authorization"

# Tests for replay prevention
npx hardhat test tests/system.spec.js --grep "Replay"
```

## 📚 API Reference

### SecureVault

#### `initialize(address authorizationManagerAddress)`
Initializes the vault with AuthorizationManager reference. Can only be called once.

**Parameters:**
- `authorizationManagerAddress`: Address of deployed AuthorizationManager

**Events:** `Initialized`

---

#### `receive() external payable`
Fallback function to accept ETH deposits.

**Events:** `Deposit`

---

#### `deposit() external payable`
Explicit function to deposit ETH.

**Events:** `Deposit`

---

#### `withdraw(address payable recipient, uint256 amount, bytes32 authorizationId, bytes signature)`
Executes withdrawal with authorization validation.

**Parameters:**
- `recipient`: Address to receive funds
- `amount`: Amount to withdraw
- `authorizationId`: Unique authorization identifier
- `signature`: Signed authorization

**Events:** `Withdrawal` or `WithdrawalFailed`

---

#### `getBalance(address account) → uint256`
Returns ETH balance of an account.

---

#### `getTotalBalance() → uint256`
Returns total ETH held in vault.

---

#### `getVaultBalance() → uint256`
Returns vault's actual ETH balance (should match getTotalBalance).

---

### AuthorizationManager

#### `initialize(address vaultAddress, address signerAddress)`
Initializes the manager with vault and signer addresses. Can only be called once.

**Parameters:**
- `vaultAddress`: Address of SecureVault
- `signerAddress`: Address that signs authorizations

**Events:** `Initialized`

---

#### `verifyAuthorization(address recipient, uint256 amount, bytes32 authorizationId, bytes signature) → bool`
Verifies and consumes an authorization. Only callable by vault.

**Parameters:**
- `recipient`: Withdrawal recipient address
- `amount`: Withdrawal amount
- `authorizationId`: Unique authorization ID
- `signature`: Cryptographic signature

**Returns:** `true` if authorization is valid and consumed, `false` otherwise

**Events:** `AuthorizationConsumed` or `AuthorizationRejected`

---

#### `isAuthorizationConsumed(bytes32 authorizationId) → bool`
Checks if an authorization has been used.

---

#### `getVaultAddress() → address`
Returns the vault address.

---

#### `getSignerAddress() → address`
Returns the authorized signer address.

---

## 📋 Known Limitations

1. **Single Signer**: Only one signer address is supported. Multi-sig scenarios would require additional contract design.

2. **No Authorization Expiration**: Authorizations don't expire on-chain. They're valid indefinitely until used (or until explicitly revoked via additional contracts).

3. **No Withdrawal Cancellation**: Once an authorization is created and signed, there's no built-in mechanism to cancel it other than consuming it.

4. **Fixed Message Format**: The authorization message format is fixed in the contract. Changes to the format would require a new contract version.

5. **No Rate Limiting**: The contracts don't implement rate limiting on withdrawals. This could be added at the application level.

6. **No Pause Mechanism**: There's no emergency pause mechanism. This could be added if needed.

7. **Signature Format**: Assumes standard EIP-191 Ethereum signatures (65 bytes: v, r, s). Other signature formats would require modification.

## 🔍 Assumptions

1. **Trust in Signer**: The system assumes the signer address is trustworthy and hasn't been compromised. If the signer's private key is leaked, authorizations can be forged.

2. **Off-Chain Validation**: The system assumes off-chain validation (not enforced by contracts) ensures:
   - Authorizations are generated for legitimate withdrawal requests
   - Signer properly authenticates withdrawal requests
   - Authorization IDs are unique per withdrawal

3. **Chain Consistency**: The system assumes the blockchain network remains consistent. It doesn't handle blockchain reorganizations or forks beyond Solidity's native consensus guarantees.

4. **Recipient Validity**: The system assumes recipient addresses are valid and controlled by the intended receiver. Sending to an invalid address will lose funds.

5. **Gas Limits**: The system assumes adequate gas is available. Extremely large numbers of authorizations won't break the system but could make lookups more expensive.

6. **Contract Verification**: The deployed contracts are assumed to be verified and match the provided source code.

## 🔒 Security Considerations

### Implemented Protections

✅ **Replay Prevention**: Each authorization ID can only be used once
✅ **Signature Verification**: All authorizations must be cryptographically signed
✅ **State Consistency**: Atomic operations with state-before-transfer pattern
✅ **Access Control**: Only vault can call authorization verification
✅ **Reentrancy Prevention**: State updated before external calls
✅ **Initialization Protection**: Contracts can only be initialized once

### Recommended Best Practices

1. **Secure Signing**: Store signer private keys in secure key management systems
2. **Authorization Audit**: Log all authorization generation and consumption
3. **Rate Limiting**: Implement application-level rate limiting on withdrawals
4. **Emergency Procedures**: Establish processes for handling signer key compromise
5. **Contract Upgrades**: Plan for contract upgrades if new security requirements emerge
6. **Monitoring**: Monitor contract events for suspicious patterns

## 📝 Repository Structure

```
.
├── contracts/
│   ├── AuthorizationManager.sol
│   └── SecureVault.sol
├── scripts/
│   └── deploy.js
├── tests/
│   └── system.spec.js
├── docker/
│   ├── Dockerfile
│   └── entrypoint.sh
├── deployments/
│   ├── addresses.json (generated)
│   └── {chainId}-deployment.json (generated)
├── docker-compose.yml
├── hardhat.config.js
├── package.json
└── README.md
```

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Compile contracts
npm run compile

# 3. Run tests
npm test

# 4. Deploy locally (Option A: Hardhat)
npm run node  # Terminal 1
npm run deploy  # Terminal 2

# 4. Deploy locally (Option B: Docker)
docker-compose up

# 5. Check deployment info
cat deployments/addresses.json
```

## 🤝 Contributing

This is a task submission project. For modifications:

1. Ensure all tests pass
2. Update tests for any contract changes
3. Verify Docker deployment works
4. Update README if behavior changes

## 📄 License

MIT

---

**For questions or issues, please refer to the contract comments and test suite for detailed examples.**
