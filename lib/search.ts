export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 50;

/**
 * Normalizes the `?q=` search param so equivalent queries ("BONK", " bonk ")
 * share one cache entry and one API request.
 */
export function normalizeSearchQuery(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .slice(0, SEARCH_MAX_LENGTH);
}
