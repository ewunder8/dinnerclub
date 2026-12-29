import type { Fact } from "@/lib/club-history";

/** A club's own numbers, or yours: who comes, whose picks win, what you eat. */
export default function SoFar({ facts, cuisines }: { facts: Fact[]; cuisines: { name: string; count: number }[] }) {
  return (
    <>
      {facts.map((fact) => <p key={fact.rest} className="[overflow-wrap:anywhere]"><strong>{fact.strong}</strong> {fact.rest}</p>)}
      {cuisines.length > 0 && <Tags label="What you eat" tags={cuisines.map(({ name, count }) => `${name} ${count}`)} />}
    </>
  );
}

export function Tags({ label, tags }: { label: string; tags: string[] }) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2 mt-1">
      {tags.map((tag) => <li key={tag} className="rounded-full bg-snow px-3.5 py-1.5 text-[15px] font-semibold">{tag}</li>)}
    </ul>
  );
}
