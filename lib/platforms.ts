import type { Dinner } from "@/lib/supabase/database.types";

type Platform = NonNullable<Dinner["reservation_platform"]>;

/** Where a table can be booked, as people know them */
export const PLATFORMS: { value: Platform; name: string }[] = [
  { value: "resy", name: "Resy" },
  { value: "opentable", name: "OpenTable" },
  { value: "tock", name: "Tock" },
  { value: "other", name: "Another way" },
];

export const platformName = (platform: Platform | null): string | null => PLATFORMS.find(({ value }) => value === platform)?.name ?? null;
