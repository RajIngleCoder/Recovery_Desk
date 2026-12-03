/**
 * Pure parser for Supabase authentication deep-link callback URLs.
 * Supports implicit-flow hash fragments (#access_token=...&refresh_token=...),
 * PKCE query params (?code=...), OTP token hashes (?token_hash=...&type=recovery),
 * and error fragments/queries (#error=...&error_description=...).
 */

export type AuthCallbackResult =
  | { kind: "none" }
  | { kind: "error"; message: string }
  | { kind: "session"; accessToken: string; refreshToken: string; isRecovery: boolean }
  | { kind: "code"; code: string; isRecovery: boolean }
  | { kind: "token_hash"; tokenHash: string; type: "recovery"; isRecovery: true };

function parseParamsString(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw) return result;

  const pairs = raw.split("&");
  for (const pair of pairs) {
    if (!pair) continue;
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = decodeURIComponent(pair.slice(0, eqIndex).replace(/\+/g, " "));
    const value = decodeURIComponent(pair.slice(eqIndex + 1).replace(/\+/g, " "));
    result[key] = value;
  }
  return result;
}

export function parseAuthCallbackUrl(url: string | null | undefined): AuthCallbackResult {
  if (!url || typeof url !== "string") {
    return { kind: "none" };
  }

  const hashIndex = url.indexOf("#");
  const queryIndex = url.indexOf("?");

  const pathPartEnd =
    queryIndex !== -1 && (hashIndex === -1 || queryIndex < hashIndex)
      ? queryIndex
      : hashIndex !== -1
      ? hashIndex
      : url.length;
  const pathPart = url.slice(0, pathPartEnd).toLowerCase();

  let queryString = "";
  if (queryIndex !== -1 && (hashIndex === -1 || queryIndex < hashIndex)) {
    queryString =
      hashIndex !== -1 ? url.slice(queryIndex + 1, hashIndex) : url.slice(queryIndex + 1);
  }
  const hashString = hashIndex !== -1 ? url.slice(hashIndex + 1) : "";

  // Merge query and hash params (hash takes precedence if duplicated)
  const params: Record<string, string> = {
    ...parseParamsString(queryString),
    ...parseParamsString(hashString),
  };

  const isResetRoute = pathPart.includes("reset-password");
  const type = params.type || "";
  const isRecovery = type === "recovery" || isResetRoute;

  if (params.error || params.error_description || params.error_code) {
    const rawDesc = params.error_description || params.error || "Invalid or expired reset link.";
    const friendly =
      params.error_code === "otp_expired" || rawDesc.toLowerCase().includes("expired")
        ? "This password reset link has expired. Please request a new one."
        : rawDesc;
    return { kind: "error", message: friendly };
  }

  if (params.access_token && params.refresh_token) {
    return {
      kind: "session",
      accessToken: params.access_token,
      refreshToken: params.refresh_token,
      isRecovery,
    };
  }

  if (params.code) {
    return {
      kind: "code",
      code: params.code,
      isRecovery,
    };
  }

  if (params.token_hash && type === "recovery") {
    return {
      kind: "token_hash",
      tokenHash: params.token_hash,
      type: "recovery",
      isRecovery: true,
    };
  }

  return { kind: "none" };
}
