import { parseAuthCallbackUrl } from "../authDeepLink";

describe("parseAuthCallbackUrl", () => {
  it("returns none for empty or unrelated URLs", () => {
    expect(parseAuthCallbackUrl(null)).toEqual({ kind: "none" });
    expect(parseAuthCallbackUrl("")).toEqual({ kind: "none" });
    expect(parseAuthCallbackUrl("recoverydesk://today")).toEqual({ kind: "none" });
  });

  it("parses implicit-flow recovery tokens from URL hash", () => {
    const url =
      "recoverydesk://reset-password#access_token=tok_abc&expires_in=3600&refresh_token=ref_xyz&token_type=bearer&type=recovery";
    expect(parseAuthCallbackUrl(url)).toEqual({
      kind: "session",
      accessToken: "tok_abc",
      refreshToken: "ref_xyz",
      isRecovery: true,
    });
  });

  it("parses PKCE authorization code from query string on reset-password", () => {
    const url = "recoverydesk://reset-password?code=pkce_code_123";
    expect(parseAuthCallbackUrl(url)).toEqual({
      kind: "code",
      code: "pkce_code_123",
      isRecovery: true,
    });
  });

  it("parses token_hash with recovery type", () => {
    const url = "recoverydesk://reset-password?token_hash=hash_123&type=recovery";
    expect(parseAuthCallbackUrl(url)).toEqual({
      kind: "token_hash",
      tokenHash: "hash_123",
      type: "recovery",
      isRecovery: true,
    });
  });

  it("returns friendly error for expired reset links", () => {
    const url =
      "recoverydesk://reset-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
    expect(parseAuthCallbackUrl(url)).toEqual({
      kind: "error",
      message: "This password reset link has expired. Please request a new one.",
    });
  });

  it("parses Expo Go exp:// recovery URLs with hash tokens or PKCE code", () => {
    expect(
      parseAuthCallbackUrl(
        "exp://192.168.1.5:8081/--/reset-password#access_token=exp_tok&refresh_token=exp_ref&type=recovery"
      )
    ).toEqual({
      kind: "session",
      accessToken: "exp_tok",
      refreshToken: "exp_ref",
      isRecovery: true,
    });

    expect(
      parseAuthCallbackUrl("exp://abc123.exp.direct/--/reset-password?code=exp_code")
    ).toEqual({
      kind: "code",
      code: "exp_code",
      isRecovery: true,
    });
  });

  it("returns raw error description for non-expiry errors", () => {
    const url = "recoverydesk://reset-password#error=server_error&error_description=Something+failed";
    expect(parseAuthCallbackUrl(url)).toEqual({
      kind: "error",
      message: "Something failed",
    });
  });
});
