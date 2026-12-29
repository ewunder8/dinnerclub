// Putting a dinner in someone's own calendar: a file for Apple and most others, links for Google and Outlook.

export type CalendarEvent = { id: string; title: string; start: Date; end: Date; location: string; details: string; url: string };

const HOURS = 2;

export function dinnerEvent({ dinnerId, who, place, at, confirmation, url }: {
  dinnerId: string;
  /** The club, or a one-off's name */
  who: string;
  place: { name: string; address: string | null; phone: string | null } | null;
  /** The exact moment */
  at: string;
  confirmation: string | null;
  url: string;
}): CalendarEvent {
  const start = new Date(at);
  return {
    id: dinnerId,
    title: place ? `${who} at ${place.name}` : who,
    start,
    end: new Date(start.getTime() + HOURS * 60 * 60 * 1000),
    location: [place?.name, place?.address].filter(Boolean).join(", "),
    details: [place?.phone, confirmation && `Confirmation: ${confirmation}`, url].filter(Boolean).join("\n"),
    url,
  };
}

/** "20270109T013000Z" */
const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escapeText = (text: string) => text.replace(/[,;\\]/g, "\\$&").replace(/\r?\n/g, "\\n");

export function calendarFile({ id, title, start, end, location, details, url }: CalendarEvent): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//dinnerclub//dinnerclub//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // Always the same for a dinner, so adding it again updates it
    `UID:${id}@dinnerclub.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(title)}`,
    ...(location ? [`LOCATION:${escapeText(location)}`] : []),
    `DESCRIPTION:${escapeText(details)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Hands the file to the browser, which opens the calendar app or downloads it */
export function openCalendarFile(event: CalendarEvent): void {
  const url = URL.createObjectURL(new Blob([calendarFile(event)], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.title.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function googleCalendarUrl({ title, start, end, location, details }: CalendarEvent): string {
  const params = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${stamp(start)}/${stamp(end)}`, location, details });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function outlookCalendarUrl({ title, start, end, location, details }: CalendarEvent): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose", rru: "addevent", subject: title,
    startdt: start.toISOString(), enddt: end.toISOString(), location, body: details,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params}`;
}
