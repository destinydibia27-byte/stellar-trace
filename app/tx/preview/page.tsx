import { notFound } from "next/navigation";
import { ReportView } from "@/components/report-view";
import { mockFailedReport } from "@/tests/mocks/txReport";

// Development only: renders MOCK data for UI work.
export default function Preview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <p className="mb-4 font-bold text-destructive">MOCK DATA: not a real transaction</p>
      <ReportView report={mockFailedReport} />
    </>
  );
}
