import { AiPanel } from "@/components/ai-panel";
import { EvidenceLinks } from "@/components/evidence-links";
import { findFailure } from "@/components/failure";
import type { TxReport } from "@/lib/types";

function xlm(stroops: string) {
  const s = stroops.padStart(8, "0");
  return `${s.slice(0, -7)}.${s.slice(-7)} XLM`;
}

export function ReportView({ report }: { report: TxReport }) {
  if (report.status === "unavailable") {
    return (
      <main className="space-y-2">
        <h1 className="text-2xl font-bold">Not available from RPC</h1>
        <p className="font-mono text-sm break-all">{report.hash}</p>
        <p className="text-muted-foreground">
          The hash may be unknown to testnet, or older than the history RPC keeps. This does not mean the transaction failed.
        </p>
      </main>
    );
  }
  const failure = findFailure(report);
  const facts = [
    ["Ledger", report.ledger],
    ["Time", report.time && new Date(report.time).toUTCString()],
    ["Fee charged", report.fee && xlm(report.fee)],
  ];

  return (
    <main className="space-y-6">
      {report.source === "snapshot" && (
        <p className="rounded-lg border-2 border-dashed p-3 text-sm font-medium">Saved snapshot, not live RPC.</p>
      )}
      <div className="space-y-2">
        <h1 className={`text-2xl font-bold ${report.status === "failed" ? "text-destructive" : ""}`}>
          Transaction {report.status === "failed" ? "failed" : "succeeded"}
        </h1>
        <p className="font-mono text-sm break-all">{report.hash}</p>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value ?? "Not reported"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-3">
            <h2 className="font-semibold">Call trace</h2>
            {report.status === "failed" && !failure && <p className="text-sm">The failure point couldn’t be determined.</p>}
            {!report.steps.length && <p className="text-sm">No call steps were decoded.</p>}
            <ol className="space-y-2">
              {report.steps.map((step) => {
                const here = failure?.stepId === step.id;
                return (
                  <li key={step.id} style={{ marginLeft: `${Math.min(step.depth, 5) * 0.75}rem` }}
                    className={`space-y-2 rounded-r-lg border-l-4 bg-card p-3 ${here ? "border-l-destructive ring-2 ring-destructive" : step.status === "failed" ? "border-l-destructive" : "border-l-primary"}`}>
                    {here && <p className="text-sm font-bold text-destructive">{failure.label}</p>}
                    <p className="font-mono font-semibold break-all">{step.fn}()</p>
                    <p className="text-xs break-all text-muted-foreground">Contract {step.contractId}</p>
                    <p className="font-mono text-xs break-all">Arguments: {JSON.stringify(step.args)}</p>
                    <p className="text-sm">Status: {step.status}</p>
                    <EvidenceLinks ids={step.evidenceIds} />
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">Evidence</h2>
            {report.evidence.map((e) => (
              <article key={e.id} id={`ev-${e.id}`} className="evidence scroll-mt-4 rounded-lg border bg-card p-3 text-sm">
                <p><span className="font-mono font-semibold">{e.id}</span> <span className="text-muted-foreground">({e.kind})</span></p>
                <p className="break-words">{e.text}</p>
                <details>
                  <summary className="cursor-pointer py-1 text-primary">Raw data</summary>
                  <pre className="max-h-80 overflow-auto font-mono text-xs">{JSON.stringify(e.raw, null, 2)}</pre>
                </details>
              </article>
            ))}
          </section>
        </div>
        <aside className="order-first lg:sticky lg:top-4 lg:order-none">
          <AiPanel key={report.hash} hash={report.hash} />
        </aside>
      </div>
    </main>
  );
}
