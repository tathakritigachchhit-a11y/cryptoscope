import type { NextRequest } from "next/server";
import { getWatchlistTokens } from "@/lib/coingecko";
import { parseAddressParam } from "@/lib/watchlist";

/**
 * GET /api/watchlist?addresses=<mint>,<mint>,...
 *
 * The watchlist lives in the browser (localStorage), so the page sends the
 * addresses here; the CoinGecko key stays on the server. Responses come from
 * the ~1 minute server cache in getWatchlistTokens. Errors return only an
 * error code, never upstream details.
 */
export async function GET(request: NextRequest) {
  const addresses = parseAddressParam(request.nextUrl.searchParams.get("addresses"));
  if (addresses === null) {
    return Response.json({ ok: false, code: "invalid_request" }, { status: 400 });
  }
  if (addresses.length === 0) {
    // Nothing to look up: no API request.
    return Response.json({
      ok: true,
      data: { tokens: [], missing: [], marketChangeUnavailable: false, fetchedAt: Date.now() },
    });
  }

  const result = await getWatchlistTokens(addresses);
  return Response.json(result, {
    status: result.ok ? 200 : result.code === "rate_limited" ? 429 : 502,
    headers: { "Cache-Control": "private, no-store" },
  });
}
