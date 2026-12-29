// Class names shared by every redesigned screen, so buttons and headings match.

/** The one main button on a screen */
export const mainButton =
  "flex items-center justify-center w-full min-h-[52px] rounded-xl bg-slate px-5 text-base font-bold text-white text-center hover:bg-slate-light transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

/** A second choice beside or under the main one */
export const plainButton =
  "flex items-center justify-center w-full min-h-[48px] rounded-xl border-[1.5px] border-slate bg-white px-5 text-base font-bold text-slate text-center hover:bg-snow transition-colors disabled:opacity-40 disabled:cursor-not-allowed";

/** The small button at the end of a row */
export const rowButton =
  "shrink-0 min-w-[64px] rounded-full border-[1.5px] border-slate px-3.5 py-1.5 text-sm font-bold text-slate text-center";

export const textLink =
  "inline-flex items-center min-h-[44px] text-base font-semibold text-slate underline underline-offset-4 hover:text-slate-light transition-colors disabled:opacity-40";

/** A link or button at the end of the navy bar, like "Edit" */
export const barButton =
  "inline-flex items-center min-h-[44px] px-3 rounded-full border border-white/30 text-[15px] font-bold hover:bg-white/10 transition-colors";

export const sectionHeading = "font-body text-lg font-bold text-ink";

export const field =
  "w-full min-h-[48px] bg-white border border-ink-faint rounded-xl px-4 py-3 text-base text-ink placeholder-ink-faint focus:outline-none focus:border-slate focus:ring-1 focus:ring-slate transition-colors";

/** A small round choice that can be on or off */
export const chip = (on: boolean) =>
  `min-h-[44px] rounded-full border px-4 text-[15px] font-semibold text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
    on ? "bg-slate border-slate text-white" : "bg-white border-ink-faint/50 text-ink hover:bg-snow"
  }`;
