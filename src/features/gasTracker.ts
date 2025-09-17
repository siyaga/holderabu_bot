// src/features/gasTracker.ts

import axios from "axios";
import { escapeMarkdownV2 } from "../bot.js"; // We will export this from bot.ts

interface GasPriceInfo {
  chain: string;
  gasPriceGwei: string;
}

// A function to get the gas price for a single chain
async function getGasForChain(
  chain: string,
  rpcUrl: string | undefined
): Promise<GasPriceInfo | null> {
  if (!rpcUrl) return null;

  const payload = { jsonrpc: "2.0", id: 1, method: "eth_gasPrice", params: [] };
  try {
    const response = await axios.post(rpcUrl, payload);
    const gasPriceWei = parseInt(response.data.result, 16);
    const gasPriceGwei = (gasPriceWei / 1e9).toFixed(2); // Convert Wei to Gwei
    return { chain, gasPriceGwei };
  } catch (error) {
    console.error(`Failed to get gas for ${chain}:`, error);
    return null;
  }
}

// The main function that gets prices for multiple chains
export async function getGasPrices(): Promise<string> {
  const promises = [
    getGasForChain("ETH", process.env.ALCHEMY_ETH_URL),
    getGasForChain("BSC", process.env.ALCHEMY_BSC_URL),
    getGasForChain("ARB", process.env.ALCHEMY_ARB_URL),
  ];

  const results = await Promise.all(promises);
  const successfulResults = results.filter(
    (r): r is GasPriceInfo => r !== null
  );

  if (successfulResults.length === 0) {
    return escapeMarkdownV2(
      "Sorry, I couldn't fetch any gas fee data right now."
    );
  }

  let message = "⛽️ *Current Gas Prices* \\(Gwei\\)\n\n";
  successfulResults.forEach((r) => {
    message += `*${r.chain}*: \`${r.gasPriceGwei}\`\n`;
  });

  return escapeMarkdownV2(message);
}
