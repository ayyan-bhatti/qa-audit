import { getAudit } from "@/lib/store/audit-store";
import { isValidAuditId } from "@/lib/audit/id";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
): Promise<Response> {
  if (!isValidAuditId(params.id)) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  const record = await getAudit(params.id);
  if (!record) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json(record);
}
