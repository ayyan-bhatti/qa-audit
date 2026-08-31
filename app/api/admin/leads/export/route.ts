import { listLeads } from "@/lib/store/lead-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: string | null): string {
  const s = value ?? "";
  // Quote if it contains comma, quote, or newline; double embedded quotes.
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// Guarded by middleware.
export async function GET(): Promise<Response> {
  const leads = await listLeads();
  const header = [
    "id",
    "kind",
    "created_at",
    "name",
    "email",
    "phone",
    "site_url",
    "status",
    "message",
    "notes",
    "audit_id",
  ];
  const rows = leads.map((l) =>
    [
      l.id,
      l.kind,
      l.createdAt,
      l.name,
      l.email,
      l.phone,
      l.siteUrl,
      l.status,
      l.message,
      l.notes,
      l.auditId,
    ]
      .map(csvCell)
      .join(",")
  );
  const csv = [header.join(","), ...rows].join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="siteauditor-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
