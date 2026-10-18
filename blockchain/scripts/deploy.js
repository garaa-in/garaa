const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("==================================================");
  console.log("  Garaa Credential Registry Deployment");
  console.log("==================================================");

  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log(`Network:   ${hre.network.name} (Chain ID: ${network.chainId})`);
  console.log(`Deployer:  ${deployer.address}`);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Balance:   ${hre.ethers.formatEther(balance)} ETH`);

  console.log("\nDeploying GaraaCredentialRegistry...");
  const RegistryFactory = await hre.ethers.getContractFactory("GaraaCredentialRegistry");
  const registry = await RegistryFactory.deploy();
  await registry.waitForDeployment();

  const contractAddress = await registry.getAddress();
  const deployTx = registry.deploymentTransaction();

  console.log("\n[SUCCESS] Contract Deployed Successfully!");
  console.log(`Contract Address: ${contractAddress}`);
  if (deployTx) {
    console.log(`Deployment Tx:   ${deployTx.hash}`);
  }

  // Save deployment artifact info for integration
  const deploymentInfo = {
    network: hre.network.name,
    chainId: Number(network.chainId),
    contractAddress,
    deployer: deployer.address,
    transactionHash: deployTx ? deployTx.hash : null,
    deployedAt: new Date().toISOString()
  };

  const outputPath = path.join(__dirname, "..", "deployment-info.json");
  fs.writeFileSync(outputPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\nDeployment details saved to: ${outputPath}`);
  console.log("==================================================");

  return deploymentInfo;
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = main;
