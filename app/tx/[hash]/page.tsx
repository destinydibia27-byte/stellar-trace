import { ReportView } from "@/components/report-view";
import { RetryButton } from "@/components/retry-button";
import { SearchForm } from "@/components/search-form";
import { InvalidHashError, RpcUnreachableError } from "@/lib/stellar/errors";
import { getTxReport } from "@/lib/stellar/getTxReport";

export default async function TxPage({ params }: PageProps<"/tx/[hash]">) {
  const { hash } = await params;
  let report;
  try {
    report = await getTxReport(hash);
  } catch (error) {
    if (error instanceof InvalidHashError) {
      return (
        <main className="max-w-2xl space-y-4">
          <h1 className="text-2xl font-bold">That isn’t a transaction hash</h1>
          <SearchForm />
        </main>
      );
    }
    if (error instanceof RpcUnreachableError) {
      return (
        <main className="space-y-4">
          <h1 className="text-2xl font-bold">Couldn’t reach Stellar RPC</h1>
          <p>The transaction was not checked. Try again in a moment.</p>
          <RetryButton />
        </main>
      );
    }
    throw error;
  }
  return <ReportView report={report} />;
}
