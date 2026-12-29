import type { CSSProperties } from "react";
import { googleMapsUrl, safeBeliUrl } from "@/lib/place-links";

type Props = {
  place: { place_id: string; name: string; beli_url?: string | null };
  className?: string;
  style?: CSSProperties;
};

/** A restaurant's Google Maps link, and its Beli link when someone has added one. */
export default function PlaceLinks({ place, className = "text-slate", style }: Props) {
  const beliUrl = safeBeliUrl(place.beli_url);
  const link = `inline-flex items-center min-h-[44px] text-[15px] font-semibold underline underline-offset-4 ${className}`;
  const open = { target: "_blank", rel: "noopener noreferrer", className: link, style };
  return (
    <>
      <a href={googleMapsUrl(place.name, place.place_id)} aria-label={`${place.name} on Google Maps`} {...open}>Google Maps</a>
      {beliUrl && <a href={beliUrl} aria-label={`${place.name} on Beli`} {...open}>Beli</a>}
    </>
  );
}
