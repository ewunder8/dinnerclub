import Sheet from "@/components/Sheet";
import { chip, mainButton } from "@/components/styles";

/** Tap people to make them cohosts, or to stop. */
export default function CohostSheet({ people, cohostIds, busy, onToggle, onClose }: {
  people: { id: string; name: string }[]; cohostIds: string[]; busy: boolean; onToggle: (id: string, isCohost: boolean) => void; onClose: () => void;
}) {
  return (
    <Sheet title="Add a cohost" onClose={onClose} footer={<button type="button" onClick={onClose} className={mainButton}>Done</button>}>
      <p className="text-ink-muted">Cohosts can lock the night and pick the winner, like you.</p>
      <div className="flex flex-wrap gap-2">
        {people.map(({ id, name }) => {
          const on = cohostIds.includes(id);
          return <button key={id} type="button" onClick={() => onToggle(id, on)} disabled={busy} aria-pressed={on} className={`${chip(on)} [overflow-wrap:anywhere]`}>{name}</button>;
        })}
      </div>
    </Sheet>
  );
}
