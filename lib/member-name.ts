/** What to call someone in their club. Never a full email address, even if they typed it as their name. */
export function memberName(person: { name?: string | null; email?: string | null } | null | undefined): string {
  return (person?.name?.trim() || person?.email || "").split("@")[0] || "Member";
}
