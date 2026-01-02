# Deployment & Testing Guide

Complete step-by-step guide to deploy, test, and interact with the Secure Vault System.

## 🚀 Quick Start (5 minutes)

### Prerequisites
- Node.js 18+
- npm or yarn
- (Optional) Docker and Docker Compose

### Fastest Path: Docker Compose

```bash
# Clone/download the repository
cd Authorization-Governed\ Vault\ System

# Run everything with one command
docker-compose up

# Expected output:
# ✓ AuthorizationManager deployed to: 0x...
# ✓ SecureVault deployed to: 0x...
# ✓ Deployment summary saved to: deployments/31337-deployment.json
```

**That's it!** The contracts are now deployed and ready to use. Check `deployments/addresses.json` for contract addresses.

---

## 📦 Full Installation & Setup

### Step 1: Install Dependencies

```bash
npm install
```

This installs:
- Hardhat (Ethereum development environment)
- ethers.js (Ethereum library)
- Chai (Testing framework)
- Other dependencies

### Step 2: Compile Contracts

```bash
npm run compile
```

Output:
```
Compiling 2 files with 0.8.20
...
✓ Compilation successful
```

---

## 🔗 Deployment Options

### Option A: Local Hardhat Node + Manual Deploy

**Terminal 1 - Start Node:**
```bash
npm run node
```

Expected output:
```
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
Account #0: 0x... (10000 ETH)
Account #1: 0x... (10000 ETH)
...
```

**Terminal 2 - Deploy Contracts:**
```bash
npm run deploy
```

Expected output:
```
============================================================
Starting Deployment of Secure Vault System
============================================================

Network: hardhat
Chain ID: 31337
Deployer: 0x...

Deploying AuthorizationManager...
✓ AuthorizationManager deployed to: 0x...

Deploying SecureVault...
✓ SecureVault deployed to: 0x...

Initializing AuthorizationManager...
✓ AuthorizationManager initialized

Initializing SecureVault...
✓ SecureVault initialized

Verifying deployment...
✓ SecureVault -> AuthorizationManager: ✓
✓ AuthorizationManager -> Vault: ✓
✓ AuthorizationManager -> Signer: ✓

✓ Deployment summary saved to: deployments/31337-deployment.json
✓ Addresses saved to: deployments/addresses.json

============================================================
Deployment Complete!
============================================================

Summary:
AuthorizationManager: 0x...
SecureVault: 0x...
Signer: 0x...
Network: hardhat (Chain ID: 31337)
```

### Option B: Docker Compose (Recommended)

```bash
docker-compose up
```

This:
1. Builds the Docker image
2. Starts a Hardhat node inside the container
3. Compiles contracts
4. Deploys contracts automatically
5. Exposes port 8545 to host

Access deployed contracts at: `http://localhost:8545`

### Option C: Docker Compose with Persistent Output

```bash
docker-compose up > deployment.log 2>&1 &
sleep 10  # Wait for deployment
cat deployment.log | grep -A 20 "Deployment Complete"
```

---

## 🧪 Running Tests

### Run All Tests

```bash
npm test
```

Expected output:
```
Secure Vault System
  Initialization
    ✓ Should initialize AuthorizationManager with correct addresses
    ✓ Should initialize SecureVault with correct AuthorizationManager
    ✓ Should not allow reinitialization of AuthorizationManager
    ✓ Should not allow reinitialization of SecureVault
  Deposits
    ✓ Should accept deposits via receive function
    ✓ Should accept deposits via deposit function
    ✓ Should update total balance correctly
    ✓ Should reject deposits with zero amount
    ✓ Should track multiple deposits per user
  Authorization
    ✓ Should validate correct authorization
    ✓ Should mark authorization as consumed after verification
    ✓ Should reject invalid signature
    ✓ Should bind authorization to specific amount
    ✓ Should bind authorization to specific recipient
  Withdrawals
    ✓ Should execute valid withdrawal
    ✓ Should update vault balance after withdrawal
    ✓ Should reject withdrawal with invalid authorization
    ✓ Should reject withdrawal if vault has insufficient balance
    ✓ Should reject withdrawal with invalid recipient
    ✓ Should reject withdrawal with zero amount
  Replay Attack Prevention
    ✓ Should prevent reuse of same authorization
    ✓ Should mark authorization as consumed immediately
    ✓ Should allow different authorization IDs
  State Consistency
    ✓ Should maintain state consistency across multiple operations
    ✓ Should not allow vault balance to go negative
    ✓ Should verify contract balance matches tracked balance
  Access Control
    ✓ Should only allow vault to call authorization verification
  Events
    ✓ Should emit Deposit event with correct data
    ✓ Should emit Withdrawal event with correct data
    ✓ Should emit AuthorizationConsumed event

31 passing (1s)
```

### Run Specific Test Suite

```bash
# Authorization tests only
npx hardhat test tests/system.spec.js --grep "Authorization"

# Replay prevention tests
npx hardhat test tests/system.spec.js --grep "Replay"

# State consistency tests
npx hardhat test tests/system.spec.js --grep "State Consistency"
```

---

## 💻 Interactive Example Flow

### Step 1: Setup

```bash
# Terminal 1: Start local node
npm run node

# Terminal 2: In another terminal, run the example
npx hardhat run scripts/example.js --network localhost
```

### Step 2: Example Output

```
============================================================
SECURE VAULT SYSTEM - EXAMPLE FLOW
============================================================

Step 1: Loading deployment information...
✓ AuthorizationManager: 0x...
✓ SecureVault: 0x...
✓ Signer: 0x...

Step 2: Setting up signers and contract instances...
✓ Deployer: 0x...
✓ Auth Signer: 0x...
✓ User 1: 0x...
✓ User 2: 0x...
✓ Recipient: 0x...

Step 3: Making deposits...
User 1 depositing 10.0 ETH...
✓ Deposit successful
User 2 depositing 10.0 ETH...
✓ Deposit successful

Total vault balance: 20.0 ETH

Step 4: Generating off-chain authorization...
Withdrawal details:
  Recipient: 0x...
  Amount: 3.0 ETH
  Authorization ID: 0x...
  Chain ID: 31337

✓ Message hash: 0x...
✓ Signature: 0x...

Step 5: Verifying authorization (on-chain)...
Authorization verification: VALID
Authorization consumed: true

Step 6: Executing withdrawal...
Recipient balance before: 1000.0 ETH
✓ Withdrawal successful
  Transaction hash: 0x...
  Gas used: 45000

Recipient balance after: 1003.0 ETH
Received: 3.0 ETH

Step 7: Verifying final state...
Total vault balance: 17.0 ETH
User 1 deposit tracked: 10.0 ETH
User 2 deposit tracked: 10.0 ETH
Contract balance: 17.0 ETH

Step 8: Demonstrating replay protection...
Attempting to use same authorization ID again...
✓ BLOCKED: Authorization was already consumed

============================================================
EXAMPLE FLOW COMPLETE
============================================================
```

---

## 🔧 Using the Authorization Utility

### Generate Authorization Programmatically

```javascript
const { ethers } = require("hardhat");
const { generateAuthorization } = require("./scripts/authUtil");

async function main() {
  const [deployer, user] = await ethers.getSigners();
  
  const vaultAddress = "0x..."; // From deployment
  const chainId = 31337; // Hardhat local
  const recipientAddress = "0x...";
  const amount = ethers.parseEther("5");
  
  // Generate authorization
  const auth = await generateAuthorization(
    vaultAddress,
    chainId,
    recipientAddress,
    amount,
    deployer  // signer
  );
  
  console.log("Generated Authorization:", auth);
  // Output:
  // {
  //   authId: "0x...",
  //   message: "0x...",
  //   signature: "0x...",
  //   amount: "5000000000000000000",
  //   recipient: "0x...",
  //   vault: "0x...",
  //   chainId: 31337,
  //   timestamp: "2024-01-01T00:00:00.000Z"
  // }
}
```

### Batch Generate Authorizations

```javascript
const { batchGenerateAuthorizations, saveAuthorizationsToFile } = require("./scripts/authUtil");

const withdrawals = [
  { recipient: "0x...", amount: ethers.parseEther("1") },
  { recipient: "0x...", amount: ethers.parseEther("2") },
  { recipient: "0x...", amount: ethers.parseEther("3") }
];

const authorizations = await batchGenerateAuthorizations(
  vaultAddress,
  chainId,
  withdrawals,
  signer
);

// Save to file
saveAuthorizationsToFile(authorizations, "./authorizations.json");
```

---

## 🐳 Docker Commands Reference

### Build Image
```bash
docker build -f docker/Dockerfile -t secure-vault:latest .
```

### Run Container
```bash
docker run -p 8545:8545 secure-vault:latest
```

### View Logs
```bash
docker logs <container-id>
```

### Stop Container
```bash
docker-compose down
```

### Clean Up
```bash
docker system prune
```

---

## 📊 Checking Deployment Info

After deployment, check contract addresses:

### From JSON File
```bash
cat deployments/addresses.json
```

Output:
```json
{
  "authorizationManager": "0x...",
  "secureVault": "0x...",
  "signer": "0x...",
  "network": 31337,
  "deployed": "2024-01-01T00:00:00.000Z"
}
```

### From Deployment Log
```bash
cat deployments/31337-deployment.json
```

Output:
```json
{
  "timestamp": "2024-01-01T00:00:00.000Z",
  "network": {
    "name": "hardhat",
    "chainId": 31337
  },
  "deployer": "0x...",
  "contracts": {
    "AuthorizationManager": {
      "address": "0x...",
      "signer": "0x..."
    },
    "SecureVault": {
      "address": "0x...",
      "authorizationManager": "0x..."
    }
  }
}
```

---

## 🔍 Verifying Deployment Success

### 1. Check Contract Deployment
```javascript
const { ethers } = require("hardhat");

const vaultAddress = "0x...";
const vault = await ethers.getContractAt("SecureVault", vaultAddress);

// Should return total balance
const balance = await vault.getTotalBalance();
console.log("Vault balance:", ethers.formatEther(balance));
```

### 2. Verify Initialization
```javascript
const authMgrAddress = await vault.getAuthorizationManager();
console.log("AuthorizationManager:", authMgrAddress);

const authMgr = await ethers.getContractAt("AuthorizationManager", authMgrAddress);
const signerAddr = await authMgr.getSignerAddress();
console.log("Signer:", signerAddr);
```

### 3. Test Deposit
```javascript
const [user] = await ethers.getSigners();
const tx = await vault.deposit({ value: ethers.parseEther("1") });
await tx.wait();
console.log("Deposit successful!");
```

---

## 🚨 Troubleshooting

### Issue: Port 8545 already in use
```bash
# Kill process using port 8545
lsof -i :8545
kill -9 <PID>
```

### Issue: Node not responding
```bash
# Wait longer for node to start
sleep 10
npx hardhat run scripts/deploy.js --network localhost
```

### Issue: Docker build fails
```bash
# Clear Docker cache
docker builder prune
docker-compose build --no-cache
```

### Issue: Tests timeout
```bash
# Increase timeout in hardhat.config.js
mocha: {
  timeout: 20000  // 20 seconds
}
```

### Issue: Contract address doesn't match
```bash
# Delete old deployments and redeploy
rm -rf artifacts/ cache/ deployments/
npm run compile
npm run deploy
```

---

## ✅ Validation Checklist

After deployment, verify:

- [ ] Contracts compiled without errors
- [ ] Deployment succeeded (check logs)
- [ ] Contract addresses saved to `deployments/addresses.json`
- [ ] All tests pass (`npm test`)
- [ ] Example flow runs successfully
- [ ] Docker deployment works (`docker-compose up`)
- [ ] Can deposit funds into vault
- [ ] Can generate authorizations
- [ ] Can execute withdrawals
- [ ] Replay protection prevents reuse

---

## 📝 Next Steps

1. **Integration**: Connect your application to the deployed contracts
2. **Testing**: Run the example flow with your own parameters
3. **Monitoring**: Set up event listeners for important contract actions
4. **Maintenance**: Monitor contract state and authorization usage

---

For more details, see [README.md](./README.md)
