import type { CoinGeckoErrorCode } from "@/lib/coingecko";

const MESSAGES: Record<CoinGeckoErrorCode, { message: string; hint: string }> = {
  missing_key: {
    message: "CryptoScope isn't connected to CoinGecko yet: the API key hasn't been configured on the server.",
    hint: "If you run this site, add the CoinGecko API key to the server's environment settings and redeploy.",
  },
  unauthorized: {
    message: "CoinGecko didn't accept this site's API key.",
    hint: "If you run this site, check that the CoinGecko API key is valid and active.",
  },
  rate_limited: {
    message: "CoinGecko's free API limit was reached for the moment.",
    hint: "Please wait about a minute, then use Refresh.",
  },
  not_found: {
    message: "CoinGecko has no data for this item.",
    hint: "Check the address or search again.",
  },
  unavailable: {
    message: "CoinGecko couldn't be reached right now.",
    hint: "This is usually temporary. Please try Refresh in a moment.",
  },
  bad_response: {
    message: "CoinGecko returned a response CryptoScope couldn't read.",
    hint: "Please try Refresh in a moment.",
  },
};

/** User-facing error. Shows no keys, status codes or server details. */
export function ErrorCard({ title, code }: { title: string; code: CoinGeckoErrorCode }) {
  const { message, hint } = MESSAGES[code];
  return (
    <div
      role="alert"
      data-error-code={code}
      className="flex gap-3 rounded-xl border border-down/25 bg-down/[0.04] p-4 sm:p-5"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="mt-0.5 h-5 w-5 shrink-0 text-down" aria-hidden>
        <circle cx="10" cy="10" r="7.25" />
        <path d="M10 6.5v4.25M10 13.4v.1" strokeLinecap="round" />
      </svg>
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-100">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">{message}</p>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          {hint} No placeholder data is shown.
        </p>
      </div>
    </div>
  );
}
