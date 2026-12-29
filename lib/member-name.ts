import { listWith } from "@/lib/nights";

/** What to call someone in their club. Never a full email address, even if they typed it as their name. */
export function memberName(person: { name?: string | null; email?: string | null } | null | undefined): string {
  return (person?.name?.trim() || person?.email || "").split("@")[0] || "Member";
}

/** "Maya", for emails and other places that talk about one friend at a time */
export function firstName(person: { name?: string | null; email?: string | null } | null | undefined): string {
  return person ? memberName(person).split(/\s+/)[0] : "Someone";
}

/** "Hosted by you and Theo", for the small line on a dinner's card */
export function hostedBy(hosts: { id: string; name: string }[], userId: string): string | null {
  if (hosts.length === 0) return null;
  const others = hosts.filter((host) => host.id !== userId).map((host) => host.name);
  return `Hosted by ${listWith("and", others.length < hosts.length ? ["you", ...others] : others)}`;
}
