import type { Recipient } from "@/lib/email";
import { peopleToEmail, type EmailPerson, type EmailPreferenceKey } from "@/lib/email-preferences";
import type { createAdminClient } from "@/lib/supabase/admin";
import { generateUnsubscribeUrl } from "@/lib/unsubscribe";

type AdminClient = ReturnType<typeof createAdminClient>;

const PERSON = "users ( id, email, email_notifications )";

function toRecipients(people: (EmailPerson | null)[], key: EmailPreferenceKey, skip: string[]): Recipient[] {
  return peopleToEmail(people, key, skip).map(({ id, email }) => ({ email, stopUrl: generateUnsubscribeUrl(id, key) }));
}

/** Everyone in a club who wants this email. Needs the admin client, because RLS hides people's emails. */
export async function clubRecipients(admin: AdminClient, clubId: string, key: EmailPreferenceKey, skip: string[] = []): Promise<Recipient[]> {
  const { data } = await admin.from("club_members").select(PERSON).eq("club_id", clubId).throwOnError();
  return toRecipients((data ?? []).map((m) => m.users), key, skip);
}

/** A one-off's guests who want this email */
export async function guestRecipients(
  admin: AdminClient, dinnerId: string, key: EmailPreferenceKey, statuses: ("going" | "maybe" | "not_going")[], skip: string[] = []
): Promise<Recipient[]> {
  const { data } = await admin.from("rsvps").select(PERSON).eq("dinner_id", dinnerId).in("status", statuses).throwOnError();
  return toRecipients((data ?? []).map((r) => r.users), key, skip);
}

/** One person, or nobody if they turned this email off */
export async function oneRecipient(admin: AdminClient, userId: string, key: EmailPreferenceKey): Promise<Recipient[]> {
  const { data } = await admin.from("users").select("id, email, email_notifications").eq("id", userId).maybeSingle();
  return toRecipients([data], key, []);
}

/** Sends to everyone. One that fails doesn't stop the rest; lib/email.ts logs it. */
export async function emailEach(recipients: Recipient[], send: (to: Recipient) => Promise<unknown>): Promise<{ sent: number; failed: number }> {
  const results = await Promise.allSettled(recipients.map(send));
  const sent = results.filter((r) => r.status === "fulfilled").length;
  return { sent, failed: results.length - sent };
}
