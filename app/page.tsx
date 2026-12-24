import { SearchForm } from "@/components/search-form";

export default function Home() {
  return (
    <main className="max-w-2xl space-y-6 pt-12">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Find where your Soroban call failed</h1>
      <p className="text-muted-foreground">
        Paste a testnet transaction hash to see the call trace, with the on-chain evidence behind each step.
      </p>
      <SearchForm />
    </main>
  );
}
