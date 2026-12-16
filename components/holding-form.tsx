"use client";

import { useId, useState, type FormEvent } from "react";
import { formatPercent, formatPrice, formatSignedUsd, formatUsd } from "@/lib/format";
import { parseAmount, validateHoldingInput } from "@/lib/portfolio";
import { plPercent } from "@/lib/portfolio-calc";
import { buttonClass } from "./ui";

/** A number as plain decimal text (never "1e-7"), for prefilling inputs. */
export function amountToInput(value: number): string {
  return value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 });
}

/**
 * Quantity + average purchase price form, used to add and to edit a holding.
 * `onSubmit` returns an error message to show, or null on success.
 */
export function HoldingForm({
  symbol,
  currentPriceUsd,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  symbol: string;
  /** CoinGecko's current price, for the "Use current price" shortcut and the preview. */
  currentPriceUsd: number | null;
  initial?: { quantity: number; avgPriceUsd: number };
  submitLabel: string;
  onSubmit: (amounts: { quantity: number; avgPriceUsd: number }) => string | null;
  onCancel?: () => void;
}) {
  const id = useId();
  const [quantity, setQuantity] = useState(initial ? amountToInput(initial.quantity) : "");
  const [avgPrice, setAvgPrice] = useState(initial ? amountToInput(initial.avgPriceUsd) : "");
  const [errors, setErrors] = useState<{ quantity?: string; avgPriceUsd?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = validateHoldingInput({ quantity, avgPriceUsd: avgPrice });
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setFormError(onSubmit({ quantity: v.quantity, avgPriceUsd: v.avgPriceUsd }));
  }

  // Live preview from what is typed (only when both parse).
  const q = parseAmount(quantity);
  const p = parseAmount(avgPrice);
  const invested = q !== null && p !== null ? q * p : null;
  const value = q !== null && currentPriceUsd !== null ? q * currentPriceUsd : null;
  const pl = invested !== null && value !== null ? value - invested : null;

  const inputClass = (bad: boolean) =>
    `h-11 w-full rounded-lg border bg-canvas px-3 text-base tabular-nums text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:ring-2 sm:text-sm ${
      bad ? "border-down/60 focus:ring-down/20" : "border-line focus:border-accent/60 focus:ring-accent/20"
    }`;

  return (
    <form onSubmit={submit} noValidate data-testid="holding-form" className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${id}-q`} className="text-sm font-medium text-zinc-200">
            Quantity
          </label>
          <p id={`${id}-qh`} className="mt-0.5 text-xs text-zinc-500">How many {symbol} you hold.</p>
          <input
            id={`${id}-q`}
            name="quantity"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. 1500"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={Boolean(errors.quantity)}
            aria-describedby={`${id}-qh${errors.quantity ? ` ${id}-qe` : ""}`}
            className={`mt-2 ${inputClass(Boolean(errors.quantity))}`}
          />
          {errors.quantity ? (
            <p id={`${id}-qe`} className="mt-1.5 text-xs text-down">{errors.quantity}</p>
          ) : null}
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-p`} className="text-sm font-medium text-zinc-200">
            Average purchase price (USD)
          </label>
          <p id={`${id}-ph`} className="mt-0.5 text-xs text-zinc-500">Per token. Use 0 for tokens you received free.</p>
          <div className="mt-2 flex gap-2">
            <input
              id={`${id}-p`}
              name="avgPrice"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. 0.00002"
              value={avgPrice}
              onChange={(e) => setAvgPrice(e.target.value)}
              aria-invalid={Boolean(errors.avgPriceUsd)}
              aria-describedby={`${id}-ph${errors.avgPriceUsd ? ` ${id}-pe` : ""}`}
              className={inputClass(Boolean(errors.avgPriceUsd))}
            />
          </div>
          {currentPriceUsd !== null ? (
            <button
              type="button"
              onClick={() => setAvgPrice(amountToInput(currentPriceUsd))}
              className="mt-1.5 -ml-1 inline-flex h-8 items-center rounded-md px-1 text-xs text-accent-soft hover:text-white hover:underline hover:underline-offset-4"
            >
              Use current price ({formatPrice(currentPriceUsd)})
            </button>
          ) : null}
          {errors.avgPriceUsd ? (
            <p id={`${id}-pe`} className="mt-1.5 text-xs text-down">{errors.avgPriceUsd}</p>
          ) : null}
        </div>
      </div>

      <dl data-testid="holding-preview" className="grid grid-cols-3 gap-3 rounded-lg border border-line-soft bg-canvas/60 px-3 py-2.5 text-xs">
        <div className="min-w-0">
          <dt className="text-zinc-500">Invested</dt>
          <dd className="mt-0.5 truncate font-medium tabular-nums text-zinc-200">{formatUsd(invested)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-zinc-500">Value now</dt>
          <dd className="mt-0.5 truncate font-medium tabular-nums text-zinc-200">{formatUsd(value)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-zinc-500">P/L</dt>
          <dd className={`mt-0.5 font-medium tabular-nums ${pl === null || pl === 0 ? "text-zinc-200" : pl > 0 ? "text-up" : "text-down"}`}>
            <span className="block truncate">{formatSignedUsd(pl)}</span>
            {pl !== null && invested !== null && plPercent(pl, invested) !== null ? (
              <span className="block truncate font-normal opacity-80">{formatPercent(plPercent(pl, invested))}</span>
            ) : null}
          </dd>
        </div>
      </dl>

      {formError ? (
        <p role="alert" className="text-sm text-down">{formError}</p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button type="button" onClick={onCancel} className={buttonClass.secondary}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className={buttonClass.primary}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
