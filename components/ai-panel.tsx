"use client";
import { useState } from "react";
import { EvidenceLinks } from "@/components/evidence-links";
import { Button } from "@/components/ui/button";
import type { Explanation } from "@/lib/types";

type State =
  | { kind: "idle" | "loading" }
  | { kind: "done"; data: Explanation }
  | { kind: "error"; message: string; retry: boolean };

const sections = [["happened", "What happened"], ["likelyCause", "Likely cause"], ["nextCheck", "Next check"]] as const;

export function AiPanel({ hash }: { hash: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function explain() {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hash }),
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.happened) return setState({ kind: "done", data: body });
      setState({
        kind: "error",
        message: body?.error ?? "The explanation service did not respond as expected.",
        retry: [429, 502, 503].includes(res.status),
      });
    } catch {
      setState({ kind: "error", message: "Couldn't reach the explanation service.", retry: true });
    }
  }

  return (
    <section aria-live="polite" className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="font-semibold">AI explanation</h2>
      {state.kind === "idle" && <Button onClick={explain}>Explain this transaction</Button>}
      {state.kind === "loading" && <p className="text-sm">Reading the evidence…</p>}
      {state.kind === "error" && (
        <>
          <p className="text-sm text-destructive">{state.message}</p>
          {state.retry && <Button variant="outline" onClick={explain}>Try again</Button>}
        </>
      )}
      {state.kind === "done" && (
        <>
          {state.data.insufficientEvidence && (
            <p className="rounded bg-muted p-2 text-sm font-medium">Insufficient evidence for a confident explanation.</p>
          )}
          {sections.map(([key, title]) => (
            <div key={key} className="space-y-1">
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="text-sm break-words">{state.data[key].text}</p>
              <EvidenceLinks ids={state.data[key].evidenceIds} />
            </div>
          ))}
        </>
      )}
    </section>
  );
}
