import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { shownStep, wantedStep } from "@/lib/steps";

/**
 * For a screen that asks one thing at a time. Each step has its own address (?step=2), so the
 * phone's Back goes one step back and keeps what's filled in. `last` is the furthest step
 * they can be on, given what they've answered: a refresh starts over from there.
 */
export function useSteps(last: number) {
  const params = useSearchParams();
  const wanted = wantedStep(params.get("step"));
  const [reached, setReached] = useState(() => Math.min(wanted, last));
  const step = shownStep({ wanted, last, reached });

  const addressOf = (next: number) => {
    const address = new URLSearchParams(params);
    address.set("step", String(next));
    return `?${address}`;
  };
  const goTo = (next: number) => {
    if (next === step) return;
    // After a refresh the address can still name a later step. Without this, Back would return to it
    if (wanted !== step) window.history.replaceState(null, "", addressOf(step));
    window.history.pushState(null, "", addressOf(next));
    setReached((furthest) => Math.max(furthest, next));
  };
  return { step, goTo };
}
