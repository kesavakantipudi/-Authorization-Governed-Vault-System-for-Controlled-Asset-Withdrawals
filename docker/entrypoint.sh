#!/bin/bash

# Docker entrypoint script for Secure Vault System
# This script starts a Hardhat node and deploys contracts

set -e

echo "================================"
echo "Secure Vault System - Docker Setup"
echo "================================"
echo ""

# Start Hardhat node in background
echo "Starting Hardhat local node..."
npx hardhat node > /tmp/hardhat-node.log 2>&1 &
HARDHAT_PID=$!

echo "Hardhat node started (PID: $HARDHAT_PID)"
echo ""

# Wait for node to be ready
echo "Waiting for node to be ready..."
for i in {1..30}; do
  if nc -z localhost 8545 2>/dev/null; then
    echo "✓ Node is ready!"
    break
  fi
  echo "Attempt $i/30 - Waiting for node..."
  sleep 1
done

# Check if node is ready
if ! nc -z localhost 8545 2>/dev/null; then
  echo "✗ Node failed to start"
  cat /tmp/hardhat-node.log
  exit 1
fi

echo ""
echo "Deploying contracts..."
echo ""

# Deploy contracts
npx hardhat run scripts/deploy.js --network localhost

echo ""
echo "================================"
echo "Setup Complete!"
echo "================================"
echo ""

# Keep the entrypoint running
wait $HARDHAT_PID
