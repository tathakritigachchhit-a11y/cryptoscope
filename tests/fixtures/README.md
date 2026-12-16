Recorded, unmodified CoinGecko Demo API responses (December 2026), used only by tests:

- `multi-tokens.json`: `GET /onchain/networks/solana/tokens/multi/{BONK},{USDC},{unlisted look-alike "Bonk"},{an address with no token}?include=top_pools`
- `simple-price.json`: `GET /simple/price?ids=bonk,usd-coin&vs_currencies=usd&include_24hr_change=true`
- `market-chart-bonk-24h.json`: `GET /coins/bonk/market_chart?vs_currency=usd&days=1` (288 five-minute points)

They are never loaded by the app.
