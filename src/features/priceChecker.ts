// src/features/priceChecker.ts

import axios from "axios";
import { escapeMarkdownV2 } from "../bot.js";

// A map to convert common symbols (BTC) to CoinGecko IDs (bitcoin)
const SYMBOL_TO_ID_MAP: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  BNB: "binancecoin",
  ARB: "arbitrum",
  OP: "optimism",
  MATIC: "matic-network",
};

export async function getTokenPrice(symbol: string): Promise<string> {
  const tokenId = SYMBOL_TO_ID_MAP[symbol.toUpperCase()];

  if (!tokenId) {
    return escapeMarkdownV2(`Sorry, I don't recognize the symbol "${symbol}".`);
  }

  const API_URL = `https://api.coingecko.com/api/v3/simple/price?ids=${tokenId}&vs_currencies=usd`;

  try {
    const response = await axios.get(API_URL);
    const price = response.data[tokenId]?.usd;

    if (!price) {
      return escapeMarkdownV2("Couldn't find a price for that token.");
    }

    const formattedPrice = price.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });
    return escapeMarkdownV2(
      `📈 The current price of *${symbol.toUpperCase()}* is \`${formattedPrice}\``
    );
  } catch (error) {
    console.error("CoinGecko API request failed:", error);
    return escapeMarkdownV2("Sorry, I couldn't fetch the price right now.");
  }
}
