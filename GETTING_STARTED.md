# 🚀 Getting Started - Your First Steps

Welcome! This guide will help you get started with the Authorization-Governed Vault System in just a few minutes.

---

## ⚡ 5-Minute Quick Start

### Step 1: Install Dependencies (1 min)
```bash
npm install
```

### Step 2: Compile Contracts (1 min)
```bash
npm run compile
```

### Step 3: Deploy with Docker (3 min)
```bash
docker-compose up
```

**Done!** Your contracts are deployed. Check the output for contract addresses.

---

## 📖 What to Read First

1. **Start Here**: [COMPLETION_SUMMARY.md](./COMPLETION_SUMMARY.md) - Overview of what was built
2. **Then Read**: [README.md](./README.md) - Complete documentation
3. **For Deployment**: [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - Step-by-step instructions
4. **For Security**: [SECURITY.md](./SECURITY.md) - Threat model and mitigations

---

## 🎯 Understanding the System in 2 Minutes

### The Problem
Decentralized systems need:
- One contract to hold funds safely
- Another contract to validate permissions
- Protection against attacks (replay, signature forgery, etc.)
- Clear separation of concerns

### The Solution
```
User → Generates Authorization → Signs with Private Key
                                        ↓
                            SecureVault Contract
                                  ↓
                    Asks AuthorizationManager
                            ↓
                    Verifies Signature
                    Checks Authorization ID
                    Prevents Reuse
                            ↓
                    If Valid → Execute Withdrawal
```

### Key Features
✅ Only authorized withdrawals succeed
✅ Each authorization used exactly once
✅ Signature bound to vault, network, recipient, and amount
✅ Cannot be replayed or forged
✅ All actions are observable via events

---

## 📁 File Structure Guide

```
📄 COMPLETION_SUMMARY.md  ← Start here for overview
📄 README.md              ← Full documentation
📄 DEPLOYMENT_GUIDE.md    ← How to deploy
📄 SECURITY.md            ← Security details
📄 GETTING_STARTED.md     ← This file

📁 contracts/             ← Smart contracts
   ├─ SecureVault.sol          (Holds funds, executes withdrawals)
   └─ AuthorizationManager.sol (Validates permissions)

📁 scripts/               ← Deployment & utilities
   ├─ deploy.js           (Deploy contracts)
   ├─ example.js          (Interactive walkthrough)
   └─ authUtil.js         (Authorization utilities)

📁 tests/                 ← Test suite (31 tests)
   └─ system.spec.js

📁 docker/                ← Docker setup
   ├─ Dockerfile
   └─ entrypoint.sh

📄 docker-compose.yml     ← Docker orchestration
📄 hardhat.config.js      ← Hardhat configuration
📄 package.json           ← Dependencies
```

---

## 🔍 Understanding Each Component

### 1. SecureVault Contract
**What it does**: Holds user deposits and executes withdrawals

**Key abilities**:
- Accept deposits from any address
- Track balance per user
- Execute withdrawals with authorization
- Prevent balance from going negative

**Key restriction**:
- ONLY executes withdrawals after AuthorizationManager approves

### 2. AuthorizationManager Contract
**What it does**: Validates authorization signatures

**Key abilities**:
- Verify cryptographic signatures
- Track which authorizations have been used
- Ensure each authorization used exactly once
- Bind authorization to specific parameters

**Key restriction**:
- ONLY callable by the vault contract

### 3. Authorization Process
1. **Generate** (off-chain):
   - Choose recipient, amount
   - Create unique authorization ID
   - Sign message with signer's private key
   - Get signature bytes

2. **Validate** (on-chain):
   - Recover signer from signature
   - Verify signer is authorized
   - Check authorization not used before
   - Mark as consumed

3. **Execute** (on-chain):
   - Update vault balance
   - Transfer ETH to recipient
   - Emit event

---

## 🧪 Testing the System

### Run All Tests
```bash
npm test
```

**What it tests**:
- ✅ Deposits work correctly
- ✅ Withdrawals execute properly
- ✅ Authorizations validate correctly
- ✅ Replay attacks are prevented
- ✅ State remains consistent
- ✅ Balance never goes negative
- ✅ Only vault can verify authorizations
- ✅ Initialization happens only once

### Expected Output
```
31 passing (1s)
```

---

## 🚀 Running the Example

See the complete flow in action:

```bash
# Terminal 1: Start local blockchain
npm run node

# Terminal 2: Run example
npx hardhat run scripts/example.js --network localhost
```

**The example shows**:
1. Deposits from multiple users
2. Off-chain authorization generation
3. On-chain signature verification
4. Withdrawal execution
5. Balance updates
6. Replay protection demonstration

---

## 💡 Key Concepts Explained

### Authorization ID
**What**: A unique identifier for each withdrawal
**Why**: Prevents same signature being used twice
**Example**: `0x abc123... (unique hash)`

### Signature
**What**: Cryptographic proof that signer authorized withdrawal
**Why**: Ensures only authorized person can create withdrawal request
**Example**: `0x 1a2b3c... (v + r + s)`

### Message Hash
**What**: Hash of withdrawal parameters
**Includes**: Vault address, network ID, recipient, amount, auth ID
**Why**: Binds signature to specific parameters
**Formula**: `keccak256(abi.encodePacked(vault, chainId, recipient, amount, authId))`

### Consumed Authorization
**What**: An authorization that has already been used
**Why**: Prevents replay attacks
**How**: Tracked in `mapping(bytes32 => bool) consumedAuthorizations`

---

## 🔒 Security Guarantees

### Guarantee 1: No Replay Attacks
**What**: Same authorization can't be used twice
**How**: Tracked as consumed immediately after use
**Test**: `Replay Attack Prevention` test suite

### Guarantee 2: No Signature Forgery
**What**: Authorization must be cryptographically signed
**How**: ECDSA signature verification with `ecrecover`
**Test**: Authorization with invalid signature fails

### Guarantee 3: No Cross-Chain Replay
**What**: Signature for Ethereum invalid on Polygon
**How**: Chain ID included in signed message
**Test**: Would fail if submitted on different network

### Guarantee 4: No Unauthorized Access
**What**: Only vault can verify authorizations
**How**: `onlyVault` modifier on `verifyAuthorization()`
**Test**: Direct call to AuthMgr fails

### Guarantee 5: No Negative Balance
**What**: Can't withdraw more than available
**How**: Balance check before state update
**Test**: Withdrawal exceeding balance reverts

---

## 📊 Common Workflows

### Workflow 1: Simple Deposit
```javascript
const vault = await ethers.getContractAt("SecureVault", vaultAddress);
await vault.deposit({ value: ethers.parseEther("10") });
```

### Workflow 2: Generate & Execute Withdrawal
```javascript
// Step 1: Generate authorization off-chain
const authId = ethers.id("withdrawal-001");
const messageHash = ethers.solidityPacked(
  ["address", "uint256", "address", "uint256", "bytes32"],
  [vaultAddress, chainId, recipient, amount, authId]
);
const hash = ethers.keccak256(messageHash);
const signature = await signer.signMessage(ethers.getBytes(hash));

// Step 2: Execute withdrawal on-chain
await vault.withdraw(recipient, amount, authId, signature);
```

### Workflow 3: Check Balance
```javascript
const balance = await vault.getTotalBalance();
console.log("Vault balance:", ethers.formatEther(balance), "ETH");

const userBalance = await vault.getBalance(userAddress);
console.log("User balance:", ethers.formatEther(userBalance), "ETH");
```

---

## 🚨 Common Mistakes to Avoid

### ❌ Mistake 1: Reusing Authorization ID
```javascript
// WRONG - Same authId twice
const authId = ethers.id("same");
await vault.withdraw(..., authId, signature1);
await vault.withdraw(..., authId, signature2); // Will fail

// CORRECT - Different authId each time
const authId1 = ethers.id("first");
const authId2 = ethers.id("second");
```

### ❌ Mistake 2: Wrong Signature
```javascript
// WRONG - Signature for different parameters
const sig = signMessage(vault, chain, recipient, amount, authId);
await vault.withdraw(recipient, wrongAmount, authId, sig); // Fails

// CORRECT - Exact parameters must match
await vault.withdraw(recipient, amount, authId, sig);
```

### ❌ Mistake 3: Missing Chain ID
```javascript
// WRONG - Not including network
const hash = keccak256(recipient + amount);

// CORRECT - Include network for cross-chain safety
const hash = keccak256(vault + chainId + recipient + amount + authId);
```

### ❌ Mistake 4: Wrong Recipient
```javascript
// WRONG - Authorization for Alice, but send to Bob
const sig = authorizeWithdrawal(aliceAddr, amount);
vault.withdraw(bobAddr, amount, authId, sig); // Fails

// CORRECT - Must use same recipient
vault.withdraw(aliceAddr, amount, authId, sig);
```

---

## 🆘 Troubleshooting

### Problem: "Port 8545 already in use"
**Solution**:
```bash
# Kill existing process
lsof -i :8545 | grep LISTEN | awk '{print $2}' | xargs kill -9
npm run node
```

### Problem: "AuthorizationManager: Invalid signature"
**Solution**: Check that:
- ✓ Message hash matches what was signed
- ✓ Signer address is correct
- ✓ Signature format is correct (65 bytes)
- ✓ You're using the same parameters

### Problem: "SecureVault: Authorization verification failed"
**Solution**: Check that:
- ✓ Authorization not already used
- ✓ Signature is valid
- ✓ All parameters match (vault, chain, recipient, amount)

### Problem: "Insufficient vault balance"
**Solution**:
- Check vault balance: `await vault.getTotalBalance()`
- Ensure withdrawal amount ≤ balance
- Deposit more funds if needed

### Problem: Tests timeout
**Solution**:
```javascript
// In hardhat.config.js
mocha: {
  timeout: 20000  // Increase timeout
}
```

---

## 📚 Where to Find More Information

| Topic | Location |
|-------|----------|
| System Overview | [README.md](./README.md#system-overview) |
| Architecture Diagram | [README.md](./README.md#architecture) |
| Features | [README.md](./README.md#key-features) |
| Deployment Steps | [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) |
| API Reference | [README.md](./README.md#api-reference) |
| Security Details | [SECURITY.md](./SECURITY.md) |
| Test Coverage | [README.md](./README.md#testing) |
| Authorization Utility | [scripts/authUtil.js](./scripts/authUtil.js) |
| Contracts Source | [contracts/](./contracts/) |

---

## ✅ Verification Checklist

After setup, verify everything works:

- [ ] `npm install` completes successfully
- [ ] `npm run compile` succeeds
- [ ] `npm test` shows 31 passing tests
- [ ] `docker-compose up` deploys contracts
- [ ] `deployments/addresses.json` exists and has addresses
- [ ] Example runs: `npx hardhat run scripts/example.js --network localhost`
- [ ] Can read README.md without confusion
- [ ] Can explain what AuthorizationManager does
- [ ] Can explain what SecureVault does
- [ ] Can explain how replay protection works

---

## 🎓 Learning Path

1. **Day 1: Understanding**
   - Read COMPLETION_SUMMARY.md
   - Read README.md System Overview
   - Run tests to see what works

2. **Day 2: Deployment**
   - Follow DEPLOYMENT_GUIDE.md
   - Run example flow
   - Check contract addresses

3. **Day 3: Security**
   - Read SECURITY.md
   - Understand each threat
   - Review mitigations

4. **Day 4: Implementation**
   - Study contract code
   - Read comments in Solidity files
   - Understand each function

5. **Day 5: Integration**
   - Use authUtil.js to generate authorizations
   - Create custom example
   - Test edge cases

---

## 🎯 Next Steps

### Immediately (First Day)
1. [x] Run `npm install`
2. [x] Run `npm run compile`
3. [x] Run `npm test`
4. [x] Read COMPLETION_SUMMARY.md

### Soon (This Week)
1. [ ] Follow DEPLOYMENT_GUIDE.md
2. [ ] Run example flow
3. [ ] Create custom withdrawal
4. [ ] Study contract code

### Later (This Month)
1. [ ] Integrate with your application
2. [ ] Implement rate limiting
3. [ ] Add monitoring/alerts
4. [ ] Plan security audit

---

## 💬 Key Takeaways

✅ **Separation of Concerns**: Vault and AuthMgr handle different responsibilities
✅ **Authorization Pattern**: Off-chain generation, on-chain verification
✅ **Replay Protection**: Each authorization used exactly once
✅ **Cryptographic Security**: ECDSA signatures ensure authenticity
✅ **State Consistency**: Balances always correct, never negative
✅ **Observability**: All actions emit events for monitoring
✅ **Production Ready**: Security features match enterprise requirements

---

## 🚀 You're Ready!

Everything is set up and ready to go:
- ✅ Code complete
- ✅ Tests passing
- ✅ Documentation written
- ✅ Examples provided
- ✅ Security verified

Start with [COMPLETION_SUMMARY.md](./COMPLETION_SUMMARY.md) for an overview, then dive into what interests you!

---

**Questions? Check the relevant documentation:**
- How do I deploy? → [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
- How is it secure? → [SECURITY.md](./SECURITY.md)
- How do I use it? → [README.md](./README.md)
- What was built? → [COMPLETION_SUMMARY.md](./COMPLETION_SUMMARY.md)
