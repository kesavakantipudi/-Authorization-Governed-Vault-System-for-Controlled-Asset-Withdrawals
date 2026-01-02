const fs = require('fs');
const path = require('path');
const hre = require("hardhat");

/**
 * Deployment script for AuthorizationManager and SecureVault contracts
 * 
 * This script:
 * 1. Deploys AuthorizationManager contract
 * 2. Initializes AuthorizationManager with vault address and signer
 * 3. Deploys SecureVault contract
 * 4. Initializes SecureVault with AuthorizationManager address
 * 5. Outputs deployment information to console and file
 */

async function main() {
  console.log("=".repeat(60));
  console.log("Starting Deployment of Secure Vault System");
  console.log("=".repeat(60));

  // Get network info
  const networkInfo = await hre.ethers.provider.getNetwork();
  console.log(`Network: ${networkInfo.name}`);
  console.log(`Chain ID: ${networkInfo.chainId}`);

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Account Balance: ${hre.ethers.formatEther(await deployer.provider.getBalance(deployer.address))} ETH`);
  console.log("");

  // ============ Deploy AuthorizationManager ============
  console.log("Deploying AuthorizationManager...");
  const AuthorizationManager = await hre.ethers.getContractFactory("AuthorizationManager");
  const authorizationManager = await AuthorizationManager.deploy();
  await authorizationManager.waitForDeployment();
  const authManagerAddress = await authorizationManager.getAddress();
  console.log(`✓ AuthorizationManager deployed to: ${authManagerAddress}`);

  // ============ Deploy SecureVault ============
  console.log("Deploying SecureVault...");
  const SecureVault = await hre.ethers.getContractFactory("SecureVault");
  const secureVault = await SecureVault.deploy();
  await secureVault.waitForDeployment();
  const vaultAddress = await secureVault.getAddress();
  console.log(`✓ SecureVault deployed to: ${vaultAddress}`);
  console.log("");

  // ============ Initialize AuthorizationManager ============
  console.log("Initializing AuthorizationManager...");
  // Use deployer as the signer for authorization
  const signerAddress = deployer.address;
  const initAuthTx = await authorizationManager.initialize(vaultAddress, signerAddress);
  await initAuthTx.wait();
  console.log(`✓ AuthorizationManager initialized`);
  console.log(`  - Vault: ${vaultAddress}`);
  console.log(`  - Signer: ${signerAddress}`);
  console.log("");

  // ============ Initialize SecureVault ============
  console.log("Initializing SecureVault...");
  const initVaultTx = await secureVault.initialize(authManagerAddress);
  await initVaultTx.wait();
  console.log(`✓ SecureVault initialized`);
  console.log(`  - AuthorizationManager: ${authManagerAddress}`);
  console.log("");

  // ============ Verification ============
  console.log("Verifying deployment...");
  const vaultAuthManager = await secureVault.getAuthorizationManager();
  const authVaultAddress = await authorizationManager.getVaultAddress();
  const authSignerAddress = await authorizationManager.getSignerAddress();

  console.log(`✓ SecureVault -> AuthorizationManager: ${vaultAuthManager === authManagerAddress ? "✓" : "✗"}`);
  console.log(`✓ AuthorizationManager -> Vault: ${authVaultAddress === vaultAddress ? "✓" : "✗"}`);
  console.log(`✓ AuthorizationManager -> Signer: ${authSignerAddress === signerAddress ? "✓" : "✗"}`);
  console.log("");

  // ============ Output Summary ============
  const deploymentSummary = {
    timestamp: new Date().toISOString(),
    network: {
      name: networkInfo.name,
      chainId: networkInfo.chainId
    },
    deployer: deployer.address,
    contracts: {
      AuthorizationManager: {
        address: authManagerAddress,
        signer: signerAddress
      },
      SecureVault: {
        address: vaultAddress,
        authorizationManager: authManagerAddress
      }
    }
  };

  // Write to deployment log file
  const deploymentDir = path.join(__dirname, '..', 'deployments');
  if (!fs.existsSync(deploymentDir)) {
    fs.mkdirSync(deploymentDir, { recursive: true });
  }

  const deploymentFile = path.join(deploymentDir, `${networkInfo.chainId}-deployment.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(deploymentSummary, (key, value) => {
    if (typeof value === 'bigint') {
      return value.toString();
    }
    return value;
  }, 2));
  console.log(`✓ Deployment summary saved to: ${deploymentFile}`);

  // Also write to a simple addresses file for easy reference
  const addressesFile = path.join(deploymentDir, 'addresses.json');
  fs.writeFileSync(addressesFile, JSON.stringify({
    authorizationManager: authManagerAddress,
    secureVault: vaultAddress,
    signer: signerAddress,
    network: networkInfo.chainId.toString(),
    deployed: new Date().toISOString()
  }, null, 2));
  console.log(`✓ Addresses saved to: ${addressesFile}`);

  console.log("");
  console.log("=".repeat(60));
  console.log("Deployment Complete!");
  console.log("=".repeat(60));
  console.log("");
  console.log("Summary:");
  console.log(`AuthorizationManager: ${authManagerAddress}`);
  console.log(`SecureVault: ${vaultAddress}`);
  console.log(`Signer: ${signerAddress}`);
  console.log(`Network: ${networkInfo.name} (Chain ID: ${networkInfo.chainId})`);
  console.log("");

  return {
    authorizationManager: authManagerAddress,
    secureVault: vaultAddress,
    signer: signerAddress,
    chainId: networkInfo.chainId
  };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
