import { InvalidHashError, RpcUnreachableError } from "@/lib/stellar/errors";
import { getTxReport } from "@/lib/stellar/getTxReport";

export async function GET(_request: Request, { params }: RouteContext<"/api/tx/[hash]">) {
  const { hash } = await params;
  try {
    return Response.json(await getTxReport(hash));
  } catch (error) {
    if (error instanceof InvalidHashError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof RpcUnreachableError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
