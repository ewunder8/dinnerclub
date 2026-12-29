import { Star } from "lucide-react";

/** Gold with a navy outline, because plain gold is too faint on white. Only decoration: say the score in words too. */
export default function StarIcon({ on, className = "w-5 h-5" }: { on: boolean; className?: string }) {
  return <Star aria-hidden="true" strokeWidth={1.6} className={`${className} text-slate ${on ? "fill-citrus" : "fill-white"}`} />;
}
