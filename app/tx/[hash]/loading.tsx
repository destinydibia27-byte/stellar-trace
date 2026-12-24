import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main aria-busy="true" className="space-y-4">
      <p>Fetching the transaction…</p>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-40" />
    </main>
  );
}
