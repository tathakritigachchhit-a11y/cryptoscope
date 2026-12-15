/**
 * A Solana mint address is a base58-encoded 32-byte public key (32–44 chars).
 * Checking the format first avoids spending an API request on obvious garbage.
 * Case matters in base58, so addresses are never lowercased.
 */
export function isSolanaAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
}

export const geckoTerminalTokenUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/tokens/${address}`;
export const geckoTerminalPoolUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/pools/${address}`;
export const solscanTokenUrl = (address: string) => `https://solscan.io/token/${address}`;
export const coingeckoCoinUrl = (id: string) =>
  `https://www.coingecko.com/en/coins/${encodeURIComponent(id)}`;
