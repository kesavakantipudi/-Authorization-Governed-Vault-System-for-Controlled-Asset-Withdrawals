FROM node:18-alpine

WORKDIR /app

# Install required tools
RUN apk add --no-cache netcat-openbsd bash

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm install

# Copy entire project
COPY . .

# Expose Hardhat node port
EXPOSE 8545

# Set entrypoint
ENTRYPOINT ["sh", "./docker/entrypoint.sh"]
