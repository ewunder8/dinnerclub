// Pure rules for the login screens: what they say, and which invite someone came from.

type Invite = { kind: "club" | "one-off"; token: string } | { kind: "dinner"; token: string; dinnerId: string };

const NOWHERE = "https://dinnerclub.invalid";

/** The invite behind a return address, so the login page can show what someone is joining */
export function inviteInPath(path: string): Invite | null {
  try {
    const address = new URL(path, NOWHERE);
    // People who haven't set up their profile go through there first
    const inner = address.pathname === "/onboarding" ? new URL(address.searchParams.get("next") ?? "/", NOWHERE) : address;
    const parts = inner.pathname.split("/").slice(1).map(decodeURIComponent);
    if (parts[0] === "dinners" && parts[1] === "join") return parts[2] ? { kind: "one-off", token: parts[2] } : null;
    if (parts[0] !== "join" || !parts[1]) return null;
    const dinnerId = parts[2] === "complete" ? inner.searchParams.get("dinner") : parts[2];
    return dinnerId ? { kind: "dinner", token: parts[1], dinnerId } : { kind: "club", token: parts[1] };
  } catch {
    return null; // Not an address anyone could have been sent
  }
}

export function doorWords({ signup, invited, next }: { signup: boolean; invited: boolean; next: string }): { heading: string; text: string | null } {
  if (!signup) return { heading: "Welcome back", text: null };
  if (invited) return { heading: "Join the table", text: "Make a free account and you're in." };
  return { heading: next === "/clubs/new" ? "Start your club" : "Make your account", text: "It's free." };
}

export const TRY_AGAIN = "That didn't work. Check your connection, then try again.";

const PROBLEMS: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Try again, or reset your password.",
  user_already_exists: "You already have an account. Log in instead.",
  email_exists: "You already have an account. Log in instead.",
  email_address_invalid: "That email address doesn't look right. Check it, then try again.",
  validation_failed: "That email address doesn't look right. Check it, then try again.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  same_password: "That's already your password. Pick a new one.",
  over_email_send_rate_limit: "It's too soon to send another email. Wait a minute, then try again.",
  over_request_rate_limit: "That's a lot of tries. Wait a minute, then try again.",
};

export const signInProblem = (error: { code?: string }): string => PROBLEMS[error.code ?? ""] ?? TRY_AGAIN;

export const MIN_PASSWORD = 6;
export const newPasswordProblem = (password: string): string | null =>
  password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : null;
