import type { TxReport } from "@/lib/types";

export function findFailure(report: TxReport): { stepId: string; label: string } | null {
  if (report.status !== "failed") return null;
  if (report.steps.some((s) => s.id === report.failureStepId)) {
    return { stepId: report.failureStepId!, label: "Failure point" };
  }
  const failed = report.steps.filter((s) => s.status === "failed");
  if (!failed.length) return null;
  const deepest = failed.reduce((a, b) => (b.depth >= a.depth ? b : a));
  return { stepId: deepest.id, label: "Deepest failed step" };
}
