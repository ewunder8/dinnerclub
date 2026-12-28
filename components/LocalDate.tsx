"use client";

import { useState, useEffect } from "react";
import { browserTimeZone, formatInZone, validTimeZone } from "@/lib/timezone";

type Props = {
  iso: string;
  options?: Intl.DateTimeFormatOptions;
  /** The dinner's time zone. Without one, the viewer's own zone is used. */
  timeZone?: string | null;
};

const DEFAULT_OPTIONS: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric" };

export default function LocalDate({ iso, options = DEFAULT_OPTIONS, timeZone }: Props) {
  const knownZone = validTimeZone(timeZone);
  // The viewer's zone is only known in the browser, so wait for mount to avoid an SSR mismatch
  const [viewerZone, setViewerZone] = useState<string | null>(null);
  useEffect(() => setViewerZone(browserTimeZone()), []);

  const zone = knownZone ?? viewerZone;
  return <>{zone ? formatInZone(iso, zone, options) : null}</>;
}
