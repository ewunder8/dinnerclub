// Links out to a restaurant's pages. No imports, so the tests can load this file directly.

export function googleMapsUrl(name: string, placeId: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${encodeURIComponent(placeId)}`;
}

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
