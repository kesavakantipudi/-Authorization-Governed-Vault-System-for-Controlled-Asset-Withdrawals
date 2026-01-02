/**
 * Authorization Generation Utility
 * 
 * This utility helps generate off-chain authorizations for withdrawals
 * 
 * Usage:
 * const { generateAuthorization } = require('./authUtil');
 * const auth = await generateAuthorization(vaultAddr, chainId, recipient, amount, signer);
 */

const { ethers } = require("ethers");

/**
 * Generates a cryptographically signed authorization
 * 
 * @param {string} vaultAddress - SecureVault contract address
 * @param {number} chainId - Network chain ID
 * @param {string} recipientAddress - Withdrawal recipient
 * @param {string} amount - Amount in wei
 * @param {Signer} signer - Ethers signer to sign the authorization
 * @param {string} customAuthId - Optional custom auth ID (auto-generated if not provided)
 * @returns {Promise<{authId, message, signature, amount, recipient, vault, chainId}>}
 */
async function generateAuthorization(
  vaultAddress,
  chainId,
  recipientAddress,
  amount,
  signer,
  customAuthId = null
) {
  // Validate inputs
  if (!ethers.isAddress(vaultAddress)) {
    throw new Error("Invalid vault address");
  }
  if (!ethers.isAddress(recipientAddress)) {
    throw new Error("Invalid recipient address");
  }

  // Generate unique authorization ID if not provided
  const authId = customAuthId || ethers.id("auth-" + Date.now() + "-" + Math.random());

  // Construct message (MUST match contract logic)
  const messageHash = ethers.solidityPacked(
    ["address", "uint256", "address", "uint256", "bytes32"],
    [vaultAddress, chainId, recipientAddress, amount, authId]
  );

  // Compute hash
  const hash = ethers.keccak256(messageHash);

  // Sign the hash
  const signature = await signer.signMessage(ethers.getBytes(hash));

  return {
    authId,
    message: ethers.keccak256(messageHash),
    signature,
    amount: amount.toString(),
    recipient: recipientAddress,
    vault: vaultAddress,
    chainId,
    timestamp: new Date().toISOString()
  };
}

/**
 * Verifies that a signature is valid for a given set of parameters
 * 
 * @param {string} signature - The signature to verify
 * @param {string} vaultAddress - SecureVault contract address
 * @param {number} chainId - Network chain ID
 * @param {string} recipientAddress - Withdrawal recipient
 * @param {string} amount - Amount in wei
 * @param {string} authId - Authorization ID
 * @returns {string} - The recovered signer address
 */
function recoverSigner(signature, vaultAddress, chainId, recipientAddress, amount, authId) {
  // Reconstruct the message
  const messageHash = ethers.solidityPacked(
    ["address", "uint256", "address", "uint256", "bytes32"],
    [vaultAddress, chainId, recipientAddress, amount, authId]
  );

  const hash = ethers.keccak256(messageHash);

  // Recover signer
  const recovered = ethers.recoverAddress(hash, signature);
  return recovered;
}

/**
 * Batch generates multiple authorizations
 * 
 * @param {string} vaultAddress - SecureVault contract address
 * @param {number} chainId - Network chain ID
 * @param {Array<{recipient, amount}>} withdrawals - Array of withdrawal specs
 * @param {Signer} signer - Ethers signer
 * @returns {Promise<Array>} - Array of authorization objects
 */
async function batchGenerateAuthorizations(
  vaultAddress,
  chainId,
  withdrawals,
  signer
) {
  const authorizations = [];

  for (const withdrawal of withdrawals) {
    const auth = await generateAuthorization(
      vaultAddress,
      chainId,
      withdrawal.recipient,
      withdrawal.amount,
      signer
    );
    authorizations.push(auth);
  }

  return authorizations;
}

/**
 * Saves authorizations to a JSON file for reference
 * 
 * @param {Array} authorizations - Array of authorization objects
 * @param {string} filepath - Path to save file
 */
function saveAuthorizationsToFile(authorizations, filepath) {
  const fs = require("fs");
  const path = require("path");

  const dir = path.dirname(filepath);
  if (!require("fs").existsSync(dir)) {
    require("fs").mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filepath, JSON.stringify(authorizations, null, 2));
  console.log(`Saved ${authorizations.length} authorizations to ${filepath}`);
}

module.exports = {
  generateAuthorization,
  recoverSigner,
  batchGenerateAuthorizations,
  saveAuthorizationsToFile
};
