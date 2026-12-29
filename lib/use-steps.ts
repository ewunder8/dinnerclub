import { useSearchParams } from "next/navigation";

/**
 * For a screen that asks one thing at a time. Each step has its own address (?step=2), so the
 * phone's Back goes one step back and keeps what's filled in. `last` is the furthest step
 * they can be on, given what they've answered: a refresh starts over from there.
 */
export function useSteps(last: number) {
  const params = useSearchParams();
  const wanted = Math.trunc(Number(params.get("step"))) || 1;
  const step = Math.min(Math.max(wanted, 1), last);

  const goTo = (next: number) => {
    if (next === step) return;
    const address = new URLSearchParams(params);
    address.set("step", String(next));
    window.history.pushState(null, "", `?${address}`);
  };
  return { step, goTo };
}
