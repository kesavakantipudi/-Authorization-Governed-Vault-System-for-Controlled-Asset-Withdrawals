/**
 * Example Script: Authorization and Withdrawal Flow
 * 
 * This script demonstrates the complete flow:
 * 1. Deploy contracts
 * 2. Deposit funds
 * 3. Generate off-chain authorization
 * 4. Execute withdrawal
 * 
 * Run: npx hardhat run scripts/example.js --network localhost
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("\n" + "=".repeat(60));
  console.log("SECURE VAULT SYSTEM - EXAMPLE FLOW");
  console.log("=".repeat(60) + "\n");

  // ============ Step 1: Load deployment info ============
  console.log("Step 1: Loading deployment information...");
  const deploymentFile = path.join(__dirname, "..", "deployments", "addresses.json");
  
  if (!fs.existsSync(deploymentFile)) {
    console.log("✗ Deployment file not found. Please run: npm run deploy");
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
  const { authorizationManager, secureVault, signer: signerAddress } = deployment;

  console.log(`✓ AuthorizationManager: ${authorizationManager}`);
  console.log(`✓ SecureVault: ${secureVault}`);
  console.log(`✓ Signer: ${signerAddress}\n`);

  // ============ Step 2: Get signers and contracts ============
  console.log("Step 2: Setting up signers and contract instances...");
  const [deployer, user1, user2, recipient] = await ethers.getSigners();

  // Get the signer that signed authorizations
  const signers = await ethers.getSigners();
  const authSigner = signers[0]; // First account is the signer

  const vault = await ethers.getContractAt("SecureVault", secureVault);
  const authMgr = await ethers.getContractAt("AuthorizationManager", authorizationManager);

  console.log(`✓ Deployer: ${deployer.address}`);
  console.log(`✓ Auth Signer: ${authSigner.address}`);
  console.log(`✓ User 1: ${user1.address}`);
  console.log(`✓ User 2: ${user2.address}`);
  console.log(`✓ Recipient: ${recipient.address}\n`);

  // ============ Step 3: Deposits ============
  console.log("Step 3: Making deposits...");

  const depositAmount = ethers.parseEther("10");
  
  console.log(`User 1 depositing ${ethers.formatEther(depositAmount)} ETH...`);
  let tx = await vault.connect(user1).deposit({ value: depositAmount });
  await tx.wait();
  console.log("✓ Deposit successful");

  console.log(`User 2 depositing ${ethers.formatEther(depositAmount)} ETH...`);
  tx = await vault.connect(user2).deposit({ value: depositAmount });
  await tx.wait();
  console.log("✓ Deposit successful\n");

  // Check balances
  let vaultBalance = await vault.getTotalBalance();
  console.log(`Total vault balance: ${ethers.formatEther(vaultBalance)} ETH\n`);

  // ============ Step 4: Generate Authorization ============
  console.log("Step 4: Generating off-chain authorization...");

  const withdrawAmount = ethers.parseEther("3");
  const authId = ethers.id("withdrawal-example-" + Date.now());
  const chainId = (await ethers.provider.getNetwork()).chainId;

  console.log(`Withdrawal details:`);
  console.log(`  Recipient: ${recipient.address}`);
  console.log(`  Amount: ${ethers.formatEther(withdrawAmount)} ETH`);
  console.log(`  Authorization ID: ${authId}`);
  console.log(`  Chain ID: ${chainId}`);

  // Construct message (same as done in contract)
  const messageHash = ethers.solidityPacked(
    ["address", "uint256", "address", "uint256", "bytes32"],
    [secureVault, chainId, recipient.address, withdrawAmount, authId]
  );

  console.log(`\n✓ Message hash: ${ethers.keccak256(messageHash)}`);

  // Sign the message
  const hash = ethers.keccak256(messageHash);
  const signature = await authSigner.signMessage(ethers.getBytes(hash));
  
  console.log(`✓ Signature: ${signature}\n`);

  // ============ Step 5: Execute Authorized Withdrawal ============
  console.log("Step 5: Executing authorized withdrawal through SecureVault...");

  try {
    const withdrawTx = await vault.withdraw(
      recipient.address,
      withdrawAmount,
      authId,
      signature
    );
    
    const withdrawReceipt = await withdrawTx.wait();
    console.log(`✓ Withdrawal successful!`);
    console.log(`✓ Transaction hash: ${withdrawReceipt.hash}\n`);
    
    // Check if consumed
    const isConsumed = await authMgr.isAuthorizationConsumed(authId);
    console.log(`Authorization consumed: ${isConsumed}\n`);
  } catch (error) {
    console.error(`✗ Withdrawal failed: ${error.message}\n`);
    process.exit(1);
  }

  // ============ Step 6: Demonstrate Replay Attack Prevention ============
  console.log("Step 6: Demonstrating replay attack prevention...");
  console.log("Attempting to reuse the same authorization ID...\n");

  try {
    // Try to reuse the same authId - should fail
    const replayHash = ethers.solidityPacked(
      ["address", "uint256", "address", "uint256", "bytes32"],
      [secureVault, chainId, recipient.address, withdrawAmount, authId]
    );

    const replayHashKeccak = ethers.keccak256(replayHash);
    const replaySignature = await authSigner.signMessage(ethers.getBytes(replayHashKeccak));

    await vault.withdraw(
      recipient.address,
      withdrawAmount,
      authId,
      replaySignature
    );
    
    console.log(`✗ Replay attack succeeded (security issue!)\n`);
    process.exit(1);
  } catch (error) {
    console.log(`✓ Replay attack prevented: ${error.reason || "Authorization already consumed"}\n`);
  }

  // ============ Step 7: Verify Final State ============
  console.log("Step 7: Verifying final state...");

  const finalVaultBalance = await vault.getTotalBalance();
  const user1Balance = await vault.getBalance(user1.address);
  const user2Balance = await vault.getBalance(user2.address);

  console.log(`Total vault balance: ${ethers.formatEther(finalVaultBalance)} ETH`);
  console.log(`User 1 deposit tracked: ${ethers.formatEther(user1Balance)} ETH`);
  console.log(`User 2 deposit tracked: ${ethers.formatEther(user2Balance)} ETH`);
  console.log(`Contract balance: ${ethers.formatEther(await ethers.provider.getBalance(secureVault))} ETH\n`);

  console.log("=".repeat(60));
  console.log("EXAMPLE FLOW COMPLETE");
  console.log("=".repeat(60) + "\n");

  console.log("Summary:");
  console.log(`1. Deposited ${ethers.formatEther(depositAmount)} ETH from 2 accounts`);
  console.log(`2. Generated signed authorization for ${ethers.formatEther(withdrawAmount)} ETH withdrawal`);
  console.log(`3. Executed withdrawal to ${recipient.address.substring(0, 6)}...`);
  console.log(`4. Verified replay protection prevents reuse\n`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
