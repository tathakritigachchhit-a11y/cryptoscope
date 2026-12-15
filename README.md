# CryptoScope

A simple Solana market research dashboard built on the free [CoinGecko API](https://www.coingecko.com/en/api) (Demo plan).

**Current features**

- Live SOL price, 24h change, market cap and 24h volume
- Top 10 trending Solana pools (CoinGecko on-chain data): pool, token symbol/name, DEX, price, 24h change, 24h volume, liquidity
- Token search by name, symbol or mint address; CoinGecko-listed tokens first, unlisted look-alikes labelled
- Token details page (`/token/<mint address>`): price, 24h change, 24h volume, liquidity, market cap and FDV as reported, full mint address with copy button, GeckoTerminal / Solscan / CoinGecko links, and top pools
- Token logos in trending pools, search results and token details: CoinGecko-listed tokens only (from the API's `image_url`, validated to `coin-images.coingecko.com`); initials otherwise or if an image fails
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
- A Content-Security-Policy header limits images to this site and `coin-images.coingecko.com`.
- Endpoints used: `/simple/price`, `/onchain/networks/solana/trending_pools`, `/onchain/search/pools`, `/onchain/networks/solana/tokens/{address}` and `/onchain/networks/solana/tokens/{address}/pools`.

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
```

Data provided by CoinGecko. Not financial advice.
