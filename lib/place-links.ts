// Links out to a restaurant's pages. No imports, so the tests can load this file directly.

export function googleMapsUrl(name: string, placeId: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${encodeURIComponent(placeId)}`;
}

export function directionsUrl(name: string, placeId: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(name)}&destination_place_id=${encodeURIComponent(placeId)}`;
}

export const BELI_PROBLEM = "That isn't a Beli link. Copy it from Beli's Share button.";

const BELI_HOSTS = ["beliapp.co", "beliapp.com"];

/** A saved Beli link, or null if it goes anywhere else. Anyone signed in can save one. */
export function safeBeliUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname, href } = new URL(url);
    return protocol === "https:" && BELI_HOSTS.includes(hostname) ? href : null;
  } catch {
    return null;
  }
}

/** The Beli link someone pasted, without tracking extras, or null if it isn't one */
export function cleanBeliUrl(input: string): string | null {
  const text = input.trim();
  const safe = safeBeliUrl(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  if (!safe) return null;
  const { origin, pathname } = new URL(safe);
  return pathname === "/" ? null : `${origin}${pathname}`;
}

/** A restaurant's website, or null if it isn't a web page */
export function safeWebUrl(url: string | null | undefined): string | null {
  try {
    const { protocol, href } = new URL(url ?? "");
    return protocol === "https:" || protocol === "http:" ? href : null;
  } catch {
    return null;
  }
}
