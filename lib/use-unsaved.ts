import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Asks before someone leaves a screen with changes they haven't saved: with the back arrow,
 * the phone's Back, or by closing the page. Show a question while `asking` is true.
 */
export function useUnsaved(changed: boolean) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  // An extra history entry for this same screen, so the phone's Back lands here first
  const guard = useRef(false);
  const leaving = useRef<string | null>(null);

  useEffect(() => {
    if (changed && !guard.current) {
      window.history.pushState(null, "", window.location.href);
      guard.current = true;
    }
    const onBack = () => {
      if (!guard.current) return;
      guard.current = false;
      if (leaving.current) return router.replace(leaving.current);
      if (!changed) return window.history.back();
      window.history.pushState(null, "", window.location.href);
      guard.current = true;
      setAsking(true);
    };
    const onClose = (e: BeforeUnloadEvent) => { if (changed && !leaving.current) e.preventDefault(); };
    window.addEventListener("popstate", onBack);
    window.addEventListener("beforeunload", onClose);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("beforeunload", onClose);
    };
  }, [changed, router]);

  /** Goes for good, without asking */
  const leave = (to: string) => {
    leaving.current = to;
    if (guard.current) window.history.back();
    else router.replace(to);
  };
  return { asking, stay: () => setAsking(false), leave, tryToLeave: (to: string) => (changed ? setAsking(true) : leave(to)) };
}
