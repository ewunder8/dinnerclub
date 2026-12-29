// Which question to show on a screen that asks one at a time. lib/use-steps.ts keeps the address in step.

/** The step in the address, "?step=2" */
export function wantedStep(text: string | null): number {
  return Math.max(Math.trunc(Number(text)) || 1, 1);
}

/**
 * `last` is the furthest their answers allow, and `reached` the furthest they've gone to
 * themselves. After a refresh the address can be ahead of both, and typing must not move them on.
 */
export function shownStep({ wanted, last, reached }: { wanted: number; last: number; reached: number }): number {
  return Math.min(wanted, last, reached);
}
