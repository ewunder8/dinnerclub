import { plainButton } from "./styles";

/** Asks once, right where it matters, before something that can't be undone. */
export default function Confirm({ question, yes, no = "Keep it", busy, onYes, onNo }: {
  question: string; yes: string; no?: string; busy: boolean; onYes: () => void; onNo: () => void;
}) {
  return (
    <div role="alertdialog" aria-label={question} className="land rounded-2xl bg-snow p-4 flex flex-col gap-3">
      <p className="font-semibold [overflow-wrap:anywhere]">{question}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onYes} disabled={busy} className={plainButton}>{busy ? "Saving…" : yes}</button>
        <button type="button" onClick={onNo} disabled={busy} autoFocus className={plainButton}>{no}</button>
      </div>
    </div>
  );
}
