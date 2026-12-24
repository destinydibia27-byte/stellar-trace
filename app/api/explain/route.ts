import { groqComplete } from "@/lib/ai/groq";
import { handleExplain } from "@/lib/ai/handler";
import { getTxReport } from "@/lib/stellar/getTxReport";

export const maxDuration = 60;

export function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  return handleExplain(request, { getReport: getTxReport, complete: key ? groqComplete(key) : undefined });
}
