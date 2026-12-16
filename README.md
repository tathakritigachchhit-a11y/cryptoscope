# CryptoScope

A simple Solana market research dashboard built on the free [CoinGecko API](https://www.coingecko.com/en/api) (Demo plan).

**Current features**

- Live SOL price, 24h change, market cap and 24h volume
- Top 10 trending Solana pools (CoinGecko on-chain data): pool, token symbol/name, DEX, price, 24h change, 24h volume, liquidity
- Token search by name, symbol or mint address; CoinGecko-listed tokens first, unlisted look-alikes labelled
- Token details page (`/token/<mint address>`): price, 24h change, 24h volume, liquidity, market cap and FDV as reported, full mint address with copy button, GeckoTerminal / Solscan / CoinGecko links, and top pools
- Token logos in trending pools, search results and token details, all taken from the `image_url` the API already returns (no extra requests):
  - CoinGecko logos (`coin-images.coingecko.com`) for tokens listed on CoinGecko, shown normally
  - Community-supplied GeckoTerminal images (`assets.geckoterminal.com`) shown with an amber ring, a "!" badge and a note that they are unverified (look-alike tokens often copy real logos)
  - Initials when there is no valid image or it fails to load
- Branding: the CryptoScope logo (`public/brand/cryptoscope-logo.png`, as provided); its symbol, cropped unchanged, is used in the header and for `app/favicon.ico`, `app/icon.png` and `app/apple-icon.png`
- Official Solana logo on the SOL card, self-hosted at `public/brand/solana-logo.png` (from Solana Labs' [token list](https://github.com/solana-labs/token-list)), with a "SOL" badge fallback
- Personal watchlist (`/watchlist`): "Add to Watchlist" / "Remove from Watchlist" on token pages; logo, name, symbol, USD price and 24h change for up to 30 tokens; saved in the browser's localStorage (no account or database, not synced between devices)
- Token comparison (`/compare`): search by name, symbol or mint address and compare 2–4 tokens side by side (price, 24h change, 24h volume, liquidity, market cap, FDV, CoinGecko listing status). The selection lives in the URL (`/compare?tokens=<mint>,<mint>`), so a comparison can be shared
- Portfolio tracker (`/portfolio`): add Solana tokens by name, symbol or mint address with a quantity and average purchase price (USD); edit or remove holdings (with confirmation); see total value, total invested, unrealized P/L in USD and %, per-holding figures and an allocation bar. Up to 30 holdings, saved only in the browser's localStorage: no wallet connection, account, database or signing, and the data is specific to that browser and device
- Refresh button, loading skeletons, error and not-found states
- Responsive dark UI (table on desktop, cards on mobile)

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · Vercel

## How data flows

```
Browser ──> Next.js server components ──> lib/coingecko.ts ──> api.coingecko.com/api/v3
```

- `lib/coingecko.ts` is **server-only**. The API key is read from `COINGECKO_API_KEY` and sent as the `x-cg-demo-api-key` header. It is never sent to the browser or logged.
- Responses are cached on the server for ~60 seconds (`"use cache"` + `cacheLife`) to save API quota.
- A Content-Security-Policy header limits images to this site, `coin-images.coingecko.com` and `assets.geckoterminal.com`; `lib/logos.ts` validates every image URL (HTTPS, exact host, expected path, no credentials or port).
- Endpoints used: `/simple/price`, `/onchain/networks/solana/trending_pools`, `/onchain/search/pools`, `/onchain/networks/solana/tokens/{address}`, `/onchain/networks/solana/tokens/{address}/pools` and `/onchain/networks/solana/tokens/multi/{addresses}`.
- Watchlist: the browser sends its saved mint addresses to `/api/watchlist`, which validates them and makes at most two CoinGecko requests for the whole list (one multi-token request, plus `/simple/price` only if listed tokens are present), cached ~60 seconds per set of addresses. Prices are CoinGecko's on-chain token prices. The 24h change is CoinGecko's market change for listed tokens; for unlisted tokens, the change of their top pool when the token is that pool's base token; otherwise "—".
- Comparison: rendered on the server from the `tokens` URL parameter. Addresses are validated (invalid ones are ignored with a notice, duplicates dropped, at most 4) before the same two requests as the watchlist are made, cached ~60 seconds per set of addresses. Search reuses the dashboard's cached token search, and Add/Remove links are not prefetched, so no request is made for a comparison nobody opened. Missing figures show "—".
- Portfolio: holdings (mint, symbol, name, quantity, average price) live only in localStorage under `cryptoscope:portfolio:v1`. To price them, the browser sends **only the mint addresses** to the existing `/api/watchlist` route (the same at most two cached CoinGecko requests); quantities and purchase prices never leave the browser. Current value = quantity × current price, invested = quantity × average price, unrealized P/L = value − invested, P/L % = P/L ÷ invested × 100 ("—" when invested is 0). Holdings without a current CoinGecko price show "—" and are left out of the value, P/L and allocation totals (the note under the totals says so); total invested includes every holding.

## Configuration

Copy `.env.example` to `.env.local` and set your free CoinGecko Demo key:

```
COINGECKO_API_KEY=your-demo-key
```

On Vercel, add `COINGECKO_API_KEY` under **Project Settings → Environment Variables**. Never commit real keys; `.env*` files (except `.env.example`) are git-ignored.

## Scripts

```
npm run dev     # development server
npm run build   # production build
npm start       # run the production build
npm run lint
npm test        # unit tests (Node test runner, no extra dependencies)
```

Data provided by CoinGecko. Not financial advice.
