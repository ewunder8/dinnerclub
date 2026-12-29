type AuthError = { code?: string } | null;

/** True when a login failed only because the person hasn't opened their confirmation email. */
export function needsConfirmation(error: AuthError): boolean {
  return error?.code === "email_not_confirmed";
}

export function resendErrorMessage(error: AuthError): string {
  return error?.code === "over_email_send_rate_limit"
    ? "It's too soon to send another. Wait a minute, then try again."
    : "Couldn't send it. Try again in a minute.";
}

/**
 * A re-sent confirmation link can't log people in the way the first one does.
 * Supabase confirms the email, then sends them on with these details after the #.
 */
export function wasJustConfirmed(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return params.has("access_token") && params.get("type") === "signup";
}
