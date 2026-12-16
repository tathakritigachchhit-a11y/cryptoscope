import type { NextRequest } from "next/server";
import { getCoinIdForMint, getPriceHistory } from "@/lib/coingecko";
import { isPriceRange } from "@/lib/price-history";
import { isSolanaAddress } from "@/lib/solana";

/**
 * GET /api/price-history?address=<mint>&range=24h|7d|30d|90d
 *
 * Used by the token page chart when the user picks another range (the first
 * range is rendered on the server). The browser sends only a mint address:
 * the CoinGecko id comes from CoinGecko's own data for that mint, and the key
 * stays on the server. Both lookups are cached (id ~1 hour, prices ~5 minutes
 * per coin and range). Errors return only an error code, never upstream details.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const address = params.get("address") ?? "";
  const range = params.get("range");
  if (!isSolanaAddress(address) || !isPriceRange(range)) {
    return json({ ok: false, code: "invalid_request" }, 400);
  }

  const id = await getCoinIdForMint(address);
  if (!id.ok) return json(id, statusFor(id.code));
  if (id.data === null) {
    // Not listed on CoinGecko: there is no price history to fetch.
    return json({ ok: false, code: "not_listed" }, 404);
  }

  const history = await getPriceHistory(id.data, range);
  return json(history, history.ok ? 200 : statusFor(history.code));
}

function statusFor(code: string): number {
  if (code === "not_found") return 404;
  if (code === "rate_limited") return 429;
  return 502;
}

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    // Short private browser cache on top of the server cache.
    headers: { "Cache-Control": status === 200 ? "private, max-age=60" : "private, no-store" },
  });
}
