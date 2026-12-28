// ============================================================
// DinnerClub — Background work
// On Vercel a function can be frozen as soon as it replies, which cuts off
// anything still running. Handing the promise to the request's waitUntil
// keeps the function alive until it's done, without delaying the reply.
// Same mechanism as waitUntil() in @vercel/functions. Elsewhere (local dev)
// the process stays up anyway, so the promise just runs.
// ============================================================

type RequestContext = { waitUntil?: (promise: Promise<unknown>) => void };

export function runInBackground(work: Promise<unknown>): void {
  const settled = work.catch((error) => console.error("Background work failed", error));
  const holder = (globalThis as unknown as Record<symbol, { get?: () => RequestContext | undefined } | undefined>)[
    Symbol.for("@vercel/request-context")
  ];
  holder?.get?.()?.waitUntil?.(settled);
}
