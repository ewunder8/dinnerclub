// Where to send people after they sign in. The address travels through links,
// emails and cookies, so anyone can tamper with it: check it on every read.

/**
 * The return address if it stays on our own site, otherwise the fallback.
 * Control characters are refused because browsers drop them, which turns
 * "/<tab>/evil.com" into "//evil.com".
 */
export function safeReturnPath(next: string | null | undefined, fallback = "/dashboard"): string {
  return next && /^\/(?!\/)[^\\\x00-\x1f\x7f]*$/.test(next) ? next : fallback;
}

/** Link to the login page that brings people back to `next` afterwards. */
export function loginPath(next: string, { signup = false }: { signup?: boolean } = {}): string {
  return `/auth/login?${signup ? "signup=1&" : ""}next=${encodeURIComponent(next)}`;
}
