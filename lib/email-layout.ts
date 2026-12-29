import { CANCELLED, cardPaint, clubColors } from "@/lib/club-colors";

// One layout for every email: white, with the club's card inside, one button, and why you got it.
// Tables and inline styles, because many email programs ignore anything else.

export type Email = { subject: string; html: string; text: string };

/** A one-off dinner goes by its own name, in gold */
export type EmailClub = { name: string; emoji?: string | null; color?: string | null; oneOff?: boolean };

type Link = { label: string; url: string };

type Parts = {
  subject: string;
  heading: string;
  say?: string;
  card: {
    club: EmailClub;
    /** Grey, for something that isn't happening */
    off?: boolean;
    when?: string | null;
    where?: string | null;
    address?: string | null;
    extra?: string | null;
    rows?: string[];
  };
  /** Left out when there are scores to tap instead */
  button?: Link;
  also?: Link[];
  /** Five numbers in a row, with what the first and last mean */
  scores?: { links: Link[]; low: string; high: string };
  why: string;
  /** Left out for emails that can't be turned off */
  stopUrl?: string;
};

const INK = "#1a1f30", MUTED = "#4a5270", NAVY = "#2b3245", LINE = "#e3e5ec";
const FONT = "font-family:Arial,Helvetica,sans-serif;";

// Escape everything that goes into the HTML.
// Names, club names, restaurant names, and notes all come from user input.
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function layOut({ subject, heading, say, card, button, also = [], scores, why, stopUrl }: Parts): Email {
  const { club, when, where, address, extra, rows = [] } = card;
  const color = card.off ? CANCELLED : club.oneOff ? "gold" : club.color;
  const c = clubColors(color);
  // On top of the plain color, which some email programs show instead
  const blend = card.off ? "" : `background-image:${cardPaint(color)};`;
  const title = [club.emoji, club.name].filter(Boolean).join(" ");
  const p = (text: string, style: string) => `<p style="margin:0;${FONT}overflow-wrap:anywhere;${style}">${esc(text)}</p>`;
  const small = `font-size:15px;line-height:1.4;color:${c.smallText};`;
  const big = `font-size:21px;line-height:1.25;font-weight:700;color:${c.text};`;

  const cardParts = [
    when && p("Dinner on", small) + p(when, big),
    where && p("at", small) + p(where, big) + (address ? p(address, small) : ""),
    extra && p(extra, `font-size:16px;line-height:1.4;font-weight:700;color:${c.text};`),
    rows.length > 0 && rows
      .map((row) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 6px;"><tr><td bgcolor="${c.face}" style="background-color:${c.face};border-radius:10px;padding:10px 14px;">${p(row, `font-size:16px;font-weight:700;color:${c.faceText};`)}</td></tr></table>`)
      .join(""),
  ].filter(Boolean);

  const row = (content: string, space = 18) => `<tr><td style="padding:0 0 ${space}px;">${content}</td></tr>`;
  const scoreRow = scores && row(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;"><tr>${scores.links
      .map(({ label, url }) => `<td style="padding:0 3px;"><a href="${esc(url)}" style="display:block;border:2px solid ${NAVY};border-radius:12px;padding:15px 0;${FONT}font-size:20px;line-height:22px;font-weight:700;color:${NAVY};text-align:center;text-decoration:none;">${esc(label)}</a></td>`)
      .join("")}</tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:8px 3px 0;${FONT}font-size:14px;color:${MUTED};">${esc(scores.low)}</td><td align="right" style="padding:8px 3px 0;${FONT}font-size:14px;color:${MUTED};">${esc(scores.high)}</td></tr></table>`
  );
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff"><tr><td align="center" style="padding:24px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;table-layout:fixed;text-align:left;">
${row(p(heading, `font-size:24px;line-height:1.25;font-weight:700;color:${INK};`))}
${say ? row(p(say, `font-size:16px;line-height:1.5;color:${INK};`)) : ""}
<tr><td bgcolor="${c.card}" style="background-color:${c.card};${blend}border-radius:16px;padding:20px;">
${p(title, `font-size:18px;line-height:1.3;font-weight:700;color:${c.text};`)}
${cardParts.length > 0 ? `<div style="border-top:2px dotted ${c.smallText};margin:14px 0 0;font-size:0;line-height:0;">&nbsp;</div>` : ""}
${cardParts.map((part) => `<div style="padding-top:12px;">${part}</div>`).join("\n")}
</td></tr>
<tr><td style="font-size:0;line-height:0;height:18px;">&nbsp;</td></tr>
${scores ? scoreRow : ""}
${button ? row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="${NAVY}" style="background-color:${NAVY};border-radius:12px;"><a href="${esc(button.url)}" style="display:block;padding:15px 20px;${FONT}font-size:17px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none;overflow-wrap:anywhere;">${esc(button.label)}</a></td></tr></table>`) : ""}
${also.map((link) => row(`<p style="margin:0;text-align:center;"><a href="${esc(link.url)}" style="${FONT}font-size:16px;line-height:32px;color:${NAVY};">${esc(link.label)}</a></p>`, 8)).join("")}
<tr><td style="border-top:1px solid ${LINE};padding-top:14px;${FONT}font-size:14px;line-height:1.5;color:${MUTED};overflow-wrap:anywhere;">${esc(why)}${stopUrl ? ` <a href="${esc(stopUrl)}" style="color:${NAVY};">Stop these emails</a>` : ""}<br>dinnerclub</td></tr>
</table>
</td></tr></table>
</body>
</html>`;

  const text = [
    heading,
    say,
    [title, when && `Dinner on ${when}`, where && `At ${where}${address ? `, ${address}` : ""}`, extra, ...rows.map((r) => `- ${r}`)].filter(Boolean).join("\n"),
    scores && scores.links.map(({ label, url }, i) => `${label}${i === 0 ? `, ${scores.low}` : i === scores.links.length - 1 ? `, ${scores.high}` : ""}: ${url}`).join("\n"),
    button && `${button.label}: ${button.url}`,
    ...also.map((link) => `${link.label}: ${link.url}`),
    why,
    stopUrl && `Stop these emails: ${stopUrl}`,
  ].filter(Boolean).join("\n\n");

  // A line break in a subject would make Resend refuse the email
  return { subject: subject.replace(/\s+/g, " ").trim(), html, text };
}
