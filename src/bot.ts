// src/bot.ts

import { Telegraf } from "telegraf";
import axios from "axios";
import * as dotenv from "dotenv";
// NEW: Import the new feature functions
import { getGasPrices } from "./features/gasTracker.js";
import { getTokenPrice } from "./features/priceChecker.js";

dotenv.config();

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
if (!TELEGRAM_TOKEN) {
  throw new Error("Error: TELEGRAM_TOKEN not found in .env file.");
}

// NEW: Export the escape function so other files can use it
export function escapeMarkdownV2(text: string): string {
  const charsToEscape = [
    "_",
    "*",
    "[",
    "]",
    "(",
    ")",
    "~",
    "`",
    ">",
    "#",
    "+",
    "-",
    "=",
    "|",
    "{",
    "}",
    ".",
    "!",
  ];
  const regex = new RegExp(`[${charsToEscape.join("\\")}]`, "g");
  return text.replace(regex, (char) => `\\${char}`);
}

// ... (The CHAIN_CONFIG, interface, and balance checker functions remain exactly the same) ...
interface ChainConfig {
  type: "evm" | "solana" | "btc";
  rpc_url?: string;
  api_url?: string;
  decimals: number;
  symbol: string;
}
const CHAIN_CONFIG: Record<string, ChainConfig> = {
  ETH: {
    type: "evm",
    rpc_url: process.env.ALCHEMY_ETH_URL,
    decimals: 18,
    symbol: "ETH",
  },
  BSC: {
    type: "evm",
    rpc_url: process.env.ALCHEMY_BSC_URL,
    decimals: 18,
    symbol: "BNB",
  },
  ARB: {
    type: "evm",
    rpc_url: process.env.ALCHEMY_ARB_URL,
    decimals: 18,
    symbol: "ETH",
  },
  OP: {
    type: "evm",
    rpc_url: process.env.ALCHEMY_OP_URL,
    decimals: 18,
    symbol: "ETH",
  },
  BASE: {
    type: "evm",
    rpc_url: process.env.ALCHEMY_BASE_URL,
    decimals: 18,
    symbol: "ETH",
  },
  SOL: {
    type: "solana",
    rpc_url: process.env.ALCHEMY_SOL_URL,
    decimals: 9,
    symbol: "SOL",
  },
  BTC: {
    type: "btc",
    api_url: "https://api.blockcypher.com/v1/btc/main/addrs/",
    decimals: 8,
    symbol: "BTC",
  },
};
async function getEvmBalance(
  config: ChainConfig,
  address: string
): Promise<number | null> {
  const payload = {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getBalance",
    params: [address, "latest"],
  };
  try {
    const response = await axios.post(config.rpc_url!, payload);
    return parseInt(response.data.result, 16) / 10 ** config.decimals;
  } catch (error) {
    console.error(`EVM balance check for ${address} failed:`, error);
    return null;
  }
}
async function getSolanaBalance(
  config: ChainConfig,
  address: string
): Promise<number | null> {
  const payload = {
    jsonrpc: "2.0",
    id: 1,
    method: "getBalance",
    params: [address],
  };
  try {
    const response = await axios.post(config.rpc_url!, payload);
    return response.data.result.value / 10 ** config.decimals;
  } catch (error) {
    console.error(`Solana balance check for ${address} failed:`, error);
    return null;
  }
}
async function getBtcBalance(
  config: ChainConfig,
  address: string
): Promise<number | null> {
  try {
    const response = await axios.get(`${config.api_url!}${address}/balance`);
    return response.data.final_balance / 10 ** config.decimals;
  } catch (error) {
    console.error(`BTC balance check for ${address} failed:`, error);
    return null;
  }
}
async function getAddressInfo(
  chainSymbol: string,
  address: string
): Promise<string> {
  chainSymbol = chainSymbol.toUpperCase();
  const config = CHAIN_CONFIG[chainSymbol];
  if (!config) {
    return `Sorry, the chain '${chainSymbol}' is not supported.`;
  }
  if (!config.rpc_url && !config.api_url) {
    return `API URL for ${chainSymbol} is not configured in your .env file.`;
  }
  let balance: number | null = null;
  if (config.type === "evm") balance = await getEvmBalance(config, address);
  else if (config.type === "solana")
    balance = await getSolanaBalance(config, address);
  else if (config.type === "btc")
    balance = await getBtcBalance(config, address);
  if (balance !== null) {
    return escapeMarkdownV2(
      `✅ Address is valid!\n\n🪙 Chain: *${chainSymbol}*\n💼 Address: \`${address}\`\n💰 Balance: \`${balance.toFixed(
        8
      )} ${config.symbol}\``
    );
  } else {
    return escapeMarkdownV2(
      `❌ Address not found, is invalid for ${chainSymbol}, or the API call failed.`
    );
  }
}
// --- (End of unchanged code) ---

// --- Bot Setup ---
const bot = new Telegraf(TELEGRAM_TOKEN);

bot.start((ctx) => {
  // Updated start message with new commands
  const message = `
Hello\\! I'm a crypto utility bot\\.

*Address Checker*
\`/check <CHAIN> <ADDRESS>\`
Checks the balance of a crypto address\\.

*Gas Tracker*
\`/gas\`
Shows current gas fees for ETH, BSC, & ARB\\.

*Price Checker*
\`/price <SYMBOL>\`
Gets the USD price of a token \\(e\\.g\\., \`/price BTC\`\\)\\.
    `;
  ctx.replyWithMarkdownV2(escapeMarkdownV2(message));
});

bot.command("check", async (ctx) => {
  const parts = ctx.message.text.split(" ");
  const [, chainSymbol, address] = parts;
  if (!chainSymbol || !address) {
    return ctx.replyWithMarkdownV2(
      escapeMarkdownV2(
        "Please provide a chain symbol and an address.\n*Example*: `/check SOL your_solana_address_here`"
      )
    );
  }
  const message = await getAddressInfo(chainSymbol, address);
  await ctx.replyWithMarkdownV2(message);
});

// NEW: Command handler for /gas
bot.command("gas", async (ctx) => {
  // Add a "typing..." indicator for better UX
  await ctx.telegram.sendChatAction(ctx.chat.id, "typing");
  const message = await getGasPrices();
  await ctx.replyWithMarkdownV2(message);
});

// NEW: Command handler for /price
bot.command("price", async (ctx) => {
  const parts = ctx.message.text.split(" ");
  const [, symbol] = parts;
  if (!symbol) {
    return ctx.replyWithMarkdownV2(
      escapeMarkdownV2(
        "Please provide a token symbol.\n*Example*: `/price ETH`"
      )
    );
  }
  await ctx.telegram.sendChatAction(ctx.chat.id, "typing");
  const message = await getTokenPrice(symbol);
  await ctx.replyWithMarkdownV2(message);
});

// Launch bot
bot.launch();
console.log(
  "TypeScript bot with new features is running... Press Ctrl-C to stop."
);

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
