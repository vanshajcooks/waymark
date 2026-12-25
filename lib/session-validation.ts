import { USERNAME_REGEX } from "./validation";

/**
 * Policy for handling legacy sessions issued before `sessionVersion` existed:
 * - A missing/undefined `sessionVersion` on either the JWT token or the DB user
 *   is treated as version 1.
 * - Existing pre-Phase-1 sessions remain valid while the user's DB
 *   `sessionVersion` is 1 (or unset).
 * - As soon as a password reset increments `dbSessionVersion` to 2+, both
 *   legacy sessions (tokenSessionVersion === undefined -> 1) and old versioned
 *   sessions (tokenSessionVersion === 1) are immediately rejected.
 */
export function isSessionVersionValid(
  tokenSessionVersion: number | undefined | null,
  dbSessionVersion: number | undefined | null
): boolean {
  const effectiveTokenVersion =
    typeof tokenSessionVersion === "number" &&
    Number.isInteger(tokenSessionVersion) &&
    tokenSessionVersion >= 1
      ? tokenSessionVersion
      : 1;

  const effectiveDbVersion =
    typeof dbSessionVersion === "number" &&
    Number.isInteger(dbSessionVersion) &&
    dbSessionVersion >= 1
      ? dbSessionVersion
      : 1;

  return effectiveTokenVersion === effectiveDbVersion;
}

/**
 * Normalizes an arbitrary string (e.g. OAuth login/name/email prefix) into a
 * valid base username matching ^[a-z0-9_-]{3,24}$.
 */
export function sanitizeUsernameBase(raw: string | null | undefined): string {
  const cleaned = (raw ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 20);

  if (cleaned.length >= 3 && USERNAME_REGEX.test(cleaned)) {
    return cleaned;
  }

  return "user";
}
