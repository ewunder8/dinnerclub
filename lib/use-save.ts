import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const FAILED = "That wasn't saved. Check your connection and try again.";

/** Runs a server action from a button, and stays busy until the page shows the result. Problems show as a message. */
export function useSave() {
  const router = useRouter();
  const [busy, start] = useTransition();

  /** `after` runs only when it worked: words to show, or something to do */
  const save = <Result extends { error?: string }>(action: () => Promise<Result>, after?: string | ((result: Result) => void)) =>
    start(async () => {
      const result = await action().catch(() => ({ error: FAILED }) as Result);
      if (result.error) toast.error(result.error);
      else if (typeof after === "string") toast.success(after);
      else after?.(result);
      start(() => router.refresh());
    });

  return { busy, save };
}
