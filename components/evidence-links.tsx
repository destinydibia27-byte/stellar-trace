export function EvidenceLinks({ ids }: { ids: string[] }) {
  if (!ids.length) return <p className="text-xs text-muted-foreground">No linked evidence</p>;
  return (
    <p className="flex flex-wrap gap-2 text-xs">
      {ids.map((id) => (
        <a key={id} href={`#ev-${id}`} className="rounded border px-2 py-1 font-mono text-primary underline">{id}</a>
      ))}
    </p>
  );
}
