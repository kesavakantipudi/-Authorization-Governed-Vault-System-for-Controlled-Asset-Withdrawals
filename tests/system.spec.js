const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * Comprehensive test suite for Secure Vault System
 * 
 * Tests cover:
 * - Contract initialization
 * - Deposit functionality
 * - Authorization validation
 * - Withdrawal execution
 * - Replay attack prevention
 * - Edge cases and error conditions
 */

describe("Secure Vault System", function () {
  let authorizationManager;
  let secureVault;
  let owner;
  let signer;
  let user1;
  let user2;
  let recipient;

  const ETH_AMOUNT = ethers.parseEther("10");

  beforeEach(async function () {
    // Get signers
    [owner, user1, user2, recipient, signer] = await ethers.getSigners();

    // Deploy AuthorizationManager
    const AuthorizationManager = await ethers.getContractFactory("AuthorizationManager");
    authorizationManager = await AuthorizationManager.deploy();
    await authorizationManager.waitForDeployment();

    // Deploy SecureVault
    const SecureVault = await ethers.getContractFactory("SecureVault");
    secureVault = await SecureVault.deploy();
    await secureVault.waitForDeployment();

    // Initialize AuthorizationManager
    await authorizationManager.initialize(
      await secureVault.getAddress(),
      signer.address
    );

    // Initialize SecureVault
    await secureVault.initialize(await authorizationManager.getAddress());
  });

  // ============ Initialization Tests ============
  describe("Initialization", function () {
    it("Should initialize AuthorizationManager with correct addresses", async function () {
      const vaultAddr = await authorizationManager.getVaultAddress();
      const signerAddr = await authorizationManager.getSignerAddress();
      
      expect(vaultAddr).to.equal(await secureVault.getAddress());
      expect(signerAddr).to.equal(signer.address);
    });

    it("Should initialize SecureVault with correct AuthorizationManager", async function () {
      const authManagerAddr = await secureVault.getAuthorizationManager();
      expect(authManagerAddr).to.equal(await authorizationManager.getAddress());
    });

    it("Should not allow reinitialization of AuthorizationManager", async function () {
      await expect(
        authorizationManager.initialize(
          await secureVault.getAddress(),
          signer.address
        )
      ).to.be.revertedWith("AuthorizationManager: Already initialized");
    });

    it("Should not allow reinitialization of SecureVault", async function () {
      await expect(
        secureVault.initialize(await authorizationManager.getAddress())
      ).to.be.revertedWith("SecureVault: Already initialized");
    });
  });

  // ============ Deposit Tests ============
  describe("Deposits", function () {
    it("Should accept deposits via receive function", async function () {
      await expect(
        user1.sendTransaction({
          to: await secureVault.getAddress(),
          value: ETH_AMOUNT
        })
      ).to.emit(secureVault, "Deposit");

      const balance = await secureVault.getBalance(user1.address);
      expect(balance).to.equal(ETH_AMOUNT);
    });

    it("Should accept deposits via deposit function", async function () {
      await expect(
        secureVault.connect(user1).deposit({ value: ETH_AMOUNT })
      ).to.emit(secureVault, "Deposit");

      const balance = await secureVault.getBalance(user1.address);
      expect(balance).to.equal(ETH_AMOUNT);
    });

    it("Should update total balance correctly", async function () {
      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });
      await secureVault.connect(user2).deposit({ value: ETH_AMOUNT });

      const totalBalance = await secureVault.getTotalBalance();
      expect(totalBalance).to.equal(ETH_AMOUNT * BigInt(2));
    });

    it("Should reject deposits with zero amount", async function () {
      await expect(
        secureVault.connect(user1).deposit({ value: 0 })
      ).to.be.revertedWith("SecureVault: Deposit amount must be greater than 0");
    });

    it("Should track multiple deposits per user", async function () {
      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });
      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });

      const balance = await secureVault.getBalance(user1.address);
      expect(balance).to.equal(ETH_AMOUNT * BigInt(2));
    });
  });

  // ============ Authorization Tests ============
  describe("Authorization", function () {
    let withdrawAmount = ethers.parseEther("5");

    async function createSignature(recipient, amount, authId) {
      const vaultAddress = await secureVault.getAddress();
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // Create message hash
      const messageHash = ethers.solidityPacked(
        ["address", "uint256", "address", "uint256", "bytes32"],
        [vaultAddress, chainId, recipient, amount, authId]
      );

      const hash = ethers.keccak256(messageHash);

      // Sign the hash
      const signature = await signer.signMessage(ethers.getBytes(hash));
      return signature;
    }

    beforeEach(async function () {
      // Deposit funds before authorization tests
      await secureVault.connect(user1).deposit({ value: ethers.parseEther("20") });
    });

    it("Should validate correct authorization", async function () {
      const authId = ethers.id("auth-001");
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      // Test by attempting withdrawal - should succeed if auth is valid
      await expect(
        secureVault.withdraw(recipient.address, withdrawAmount, authId, sig)
      ).to.emit(secureVault, "Withdrawal");
    });

    it("Should mark authorization as consumed after verification", async function () {
      const authId = ethers.id("auth-002");
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      await secureVault.withdraw(recipient.address, withdrawAmount, authId, sig);

      const isConsumed = await authorizationManager.isAuthorizationConsumed(authId);
      expect(isConsumed).to.be.true;
    });

    it("Should reject invalid signature", async function () {
      const authId = ethers.id("auth-003");
      const wrongSig = "0x" + "00".repeat(65); // Invalid signature

      await expect(
        secureVault.withdraw(recipient.address, withdrawAmount, authId, wrongSig)
      ).to.be.reverted;
    });

    it("Should bind authorization to specific amount", async function () {
      const authId = ethers.id("auth-004");
      const correctAmount = withdrawAmount;
      const wrongAmount = ethers.parseEther("10");

      const sig = await createSignature(recipient.address, correctAmount, authId);

      // Try to use with wrong amount - should fail
      await expect(
        secureVault.withdraw(recipient.address, wrongAmount, authId, sig)
      ).to.be.reverted;
    });

    it("Should bind authorization to specific recipient", async function () {
      const authId = ethers.id("auth-005");
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      // Try to use with wrong recipient - should fail
      await expect(
        secureVault.withdraw(user1.address, withdrawAmount, authId, sig)
      ).to.be.reverted;
    });
  });

  // ============ Withdrawal Tests ============
  describe("Withdrawals", function () {
    const authId = ethers.id("withdrawal-001");
    let withdrawAmount = ethers.parseEther("5");

    async function createSignature(recipient, amount, authId) {
      const vaultAddress = await secureVault.getAddress();
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const messageHash = ethers.solidityPacked(
        ["address", "uint256", "address", "uint256", "bytes32"],
        [vaultAddress, chainId, recipient, amount, authId]
      );

      const hash = ethers.keccak256(messageHash);
      const signature = await signer.signMessage(ethers.getBytes(hash));
      return signature;
    }

    beforeEach(async function () {
      // Deposit funds before withdrawal tests
      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });
    });

    it("Should execute valid withdrawal", async function () {
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      const initialBalance = await ethers.provider.getBalance(recipient.address);

      await expect(
        secureVault.withdraw(recipient.address, withdrawAmount, authId, sig)
      ).to.emit(secureVault, "Withdrawal");

      const finalBalance = await ethers.provider.getBalance(recipient.address);
      expect(finalBalance - initialBalance).to.equal(withdrawAmount);
    });

    it("Should update vault balance after withdrawal", async function () {
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      const initialVaultBalance = await secureVault.getTotalBalance();

      await secureVault.withdraw(recipient.address, withdrawAmount, authId, sig);

      const finalVaultBalance = await secureVault.getTotalBalance();
      expect(finalVaultBalance).to.equal(initialVaultBalance - withdrawAmount);
    });

    it("Should reject withdrawal with invalid authorization", async function () {
      const wrongAuthId = ethers.id("wrong-auth");
      const sig = await createSignature(recipient.address, withdrawAmount, wrongAuthId);

      // Use with different amount
      await expect(
        secureVault.withdraw(recipient.address, ethers.parseEther("10"), authId, sig)
      ).to.be.revertedWith("SecureVault: Authorization verification failed");
    });

    it("Should reject withdrawal if vault has insufficient balance", async function () {
      const largeAmount = ethers.parseEther("20");
      const sig = await createSignature(recipient.address, largeAmount, authId);

      await expect(
        secureVault.withdraw(recipient.address, largeAmount, authId, sig)
      ).to.be.revertedWith("SecureVault: Insufficient vault balance");
    });

    it("Should reject withdrawal with invalid recipient", async function () {
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      await expect(
        secureVault.withdraw(ethers.ZeroAddress, withdrawAmount, authId, sig)
      ).to.be.revertedWith("SecureVault: Invalid recipient address");
    });

    it("Should reject withdrawal with zero amount", async function () {
      const sig = await createSignature(recipient.address, 0, authId);

      await expect(
        secureVault.withdraw(recipient.address, 0, authId, sig)
      ).to.be.revertedWith("SecureVault: Withdrawal amount must be greater than 0");
    });
  });

  // ============ Replay Attack Prevention Tests ============
  describe("Replay Attack Prevention", function () {
    const authId = ethers.id("replay-test");
    let withdrawAmount = ethers.parseEther("3");

    async function createSignature(recipient, amount, authId) {
      const vaultAddress = await secureVault.getAddress();
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const messageHash = ethers.solidityPacked(
        ["address", "uint256", "address", "uint256", "bytes32"],
        [vaultAddress, chainId, recipient, amount, authId]
      );

      const hash = ethers.keccak256(messageHash);
      const signature = await signer.signMessage(ethers.getBytes(hash));
      return signature;
    }

    beforeEach(async function () {
      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });
    });

    it("Should prevent reuse of same authorization", async function () {
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      // First withdrawal should succeed
      await secureVault.withdraw(recipient.address, withdrawAmount, authId, sig);

      // Second withdrawal with same authorization should fail
      await expect(
        secureVault.withdraw(recipient.address, withdrawAmount, authId, sig)
      ).to.be.revertedWith("SecureVault: Authorization verification failed");
    });

    it("Should mark authorization as consumed immediately", async function () {
      const sig = await createSignature(recipient.address, withdrawAmount, authId);

      await secureVault.withdraw(recipient.address, withdrawAmount, authId, sig);

      const isConsumed = await authorizationManager.isAuthorizationConsumed(authId);
      expect(isConsumed).to.be.true;
    });

    it("Should allow different authorization IDs", async function () {
      const authId1 = ethers.id("auth-001");
      const authId2 = ethers.id("auth-002");

      const sig1 = await createSignature(recipient.address, withdrawAmount, authId1);
      const sig2 = await createSignature(recipient.address, withdrawAmount, authId2);

      // First withdrawal
      await secureVault.withdraw(recipient.address, withdrawAmount, authId1, sig1);

      // Second withdrawal with different auth ID should succeed
      await expect(
        secureVault.withdraw(recipient.address, withdrawAmount, authId2, sig2)
      ).to.emit(secureVault, "Withdrawal");
    });
  });

  // ============ State Consistency Tests ============
  describe("State Consistency", function () {
    const authId = ethers.id("state-test");

    async function createSignature(recipient, amount, authId) {
      const vaultAddress = await secureVault.getAddress();
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const messageHash = ethers.solidityPacked(
        ["address", "uint256", "address", "uint256", "bytes32"],
        [vaultAddress, chainId, recipient, amount, authId]
      );

      const hash = ethers.keccak256(messageHash);
      const signature = await signer.signMessage(ethers.getBytes(hash));
      return signature;
    }

    it("Should maintain state consistency across multiple operations", async function () {
      const amount1 = ethers.parseEther("2");
      const amount2 = ethers.parseEther("3");
      const amount3 = ethers.parseEther("1");

      // Multiple deposits
      await secureVault.connect(user1).deposit({ value: amount1 });
      await secureVault.connect(user2).deposit({ value: amount2 });

      let totalBalance = await secureVault.getTotalBalance();
      expect(totalBalance).to.equal(amount1 + amount2);

      // Withdrawal
      const authId1 = ethers.id("withdrawal-1");
      const sig1 = await createSignature(recipient.address, amount3, authId1);
      await secureVault.withdraw(recipient.address, amount3, authId1, sig1);

      totalBalance = await secureVault.getTotalBalance();
      expect(totalBalance).to.equal(amount1 + amount2 - amount3);

      // Another deposit and withdrawal
      await secureVault.connect(user1).deposit({ value: amount1 });
      totalBalance = await secureVault.getTotalBalance();
      expect(totalBalance).to.equal(amount1 + amount2 - amount3 + amount1);
    });

    it("Should not allow vault balance to go negative", async function () {
      const amount = ethers.parseEther("15"); // More than deposits
      const authId = ethers.id("negative-test");

      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });

      const sig = await createSignature(recipient.address, amount, authId);

      await expect(
        secureVault.withdraw(recipient.address, amount, authId, sig)
      ).to.be.revertedWith("SecureVault: Insufficient vault balance");
    });

    it("Should verify contract balance matches tracked balance", async function () {
      const deposit1 = ethers.parseEther("5");
      const deposit2 = ethers.parseEther("3");

      await secureVault.connect(user1).deposit({ value: deposit1 });
      await secureVault.connect(user2).deposit({ value: deposit2 });

      const trackedBalance = await secureVault.getTotalBalance();
      const contractBalance = await secureVault.getVaultBalance();

      expect(contractBalance).to.equal(trackedBalance);
      expect(contractBalance).to.equal(deposit1 + deposit2);
    });
  });

  // ============ Access Control Tests ============
  describe("Access Control", function () {
    it("Should only allow vault to call authorization verification", async function () {
      const authId = ethers.id("access-control");
      const amount = ethers.parseEther("1");

      await expect(
        authorizationManager.verifyAuthorization(
          recipient.address,
          amount,
          authId,
          "0x"
        )
      ).to.be.revertedWith("AuthorizationManager: Only vault can verify");
    });
  });

  // ============ Event Tests ============
  describe("Events", function () {
    const authId = ethers.id("event-test");

    async function createSignature(recipient, amount, authId) {
      const vaultAddress = await secureVault.getAddress();
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const messageHash = ethers.solidityPacked(
        ["address", "uint256", "address", "uint256", "bytes32"],
        [vaultAddress, chainId, recipient, amount, authId]
      );

      const hash = ethers.keccak256(messageHash);
      const signature = await signer.signMessage(ethers.getBytes(hash));
      return signature;
    }

    it("Should emit Deposit event with correct data", async function () {
      const amount = ethers.parseEther("5");

      const tx = await secureVault.connect(user1).deposit({ value: amount });
      const receipt = await tx.wait();
      
      const depositEvent = receipt.logs
        .map(log => {
          try {
            return secureVault.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find(event => event && event.name === "Deposit");
      
      expect(depositEvent).to.exist;
      expect(depositEvent.args.depositor).to.equal(user1.address);
      expect(depositEvent.args.amount).to.equal(amount);
    });

    it("Should emit Withdrawal event with correct data", async function () {
      const amount = ethers.parseEther("5");
      const authId = ethers.id("event-withdrawal");

      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });

      const sig = await createSignature(recipient.address, amount, authId);

      const tx = await secureVault.withdraw(recipient.address, amount, authId, sig);
      const receipt = await tx.wait();
      
      const withdrawalEvent = receipt.logs
        .map(log => {
          try {
            return secureVault.interface.parseLog(log);
          } catch {
            return null;
          }
        })
        .find(event => event && event.name === "Withdrawal");
      
      expect(withdrawalEvent).to.exist;
      expect(withdrawalEvent.args.recipient).to.equal(recipient.address);
      expect(withdrawalEvent.args.amount).to.equal(amount);
      expect(withdrawalEvent.args.authorizationId).to.equal(authId);
    });

    it("Should emit AuthorizationConsumed event", async function () {
      const amount = ethers.parseEther("2");

      await secureVault.connect(user1).deposit({ value: ETH_AMOUNT });

      const sig = await createSignature(recipient.address, amount, authId);

      // Need to listen for AuthorizationManager events
      await expect(
        secureVault.withdraw(recipient.address, amount, authId, sig)
      ).to.emit(authorizationManager, "AuthorizationConsumed");
    });
  });
});
