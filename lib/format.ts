const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";

/**
 * Formats a USD price. Very small prices (common for long-tail tokens) use
 * the "0.0₄938" notation, meaning four zeros after "0.0" before the digits.
 */
export function formatPrice(value: number | null): string {
  if (value === null) return "—";
  const usd = (n: number) =>
    n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    });
  if (value >= 1) return usd(value);
  if (value >= 0.0001) {
    const rounded = Number(value.toPrecision(4));
    return rounded >= 1 ? usd(rounded) : `$${rounded}`; // e.g. 0.99999 -> $1.00
  }
  if (value <= 0) return "$0";

  // 4 significant digits, rounded: 0.0000100048 -> "0.0₄1000"
  let exponent = Math.floor(Math.log10(value));
  let mantissa = Number((value / 10 ** exponent).toPrecision(4));
  if (mantissa >= 10) {
    mantissa /= 10;
    exponent += 1;
  }
  const zeros = -exponent - 1;
  const digits = mantissa.toFixed(3).replace(".", "");
  const sub = String(zeros)
    .split("")
    .map((d) => SUBSCRIPT[Number(d)])
    .join("");
  return `$0.0${sub}${digits}`;
}

export function formatCompactUsd(value: number | null): string {
  if (value === null) return "—";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  });
}

export function formatPercent(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatTimeUtc(ms: number): string {
  return `${new Date(ms).toLocaleTimeString("en-GB", { timeZone: "UTC" })} UTC`;
}

/**
 * USD amount for portfolio figures: "$1,234.56"; amounts under $1 use the
 * price notation ("$0.4521", "$0.0₄1834") so small values never round to $0.00.
 */
export function formatUsd(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return "$0.00";
  if (Math.abs(value) < 1) return value < 0 ? `-${formatPrice(-value)}` : formatPrice(value);
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

/** Signed USD amount for profit/loss: "+$12.30", "-$4.00", "$0.00". */
export function formatSignedUsd(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return "$0.00";
  return `${value > 0 ? "+" : "-"}${formatUsd(Math.abs(value))}`;
}

/** Token quantity: "1,500,000", "2.5", "0.000125". Never rounds a small amount to 0. */
export function formatQuantity(value: number): string {
  if (value === 0) return "0";
  if (Math.abs(value) >= 1) return value.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return value.toLocaleString("en-US", { maximumSignificantDigits: 6 });
}
