import { parseSubmission } from "@/lib/validate-submission";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return Response.json({ error: "Send JSON." }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Could not read that submission." }, { status: 400 });
  }

  const parsed = parseSubmission(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const recent = await sql<{ count: string }>(
      "select count(*)::text as count from program_submissions where created_at > now() - interval '10 minutes'",
    );
    if (Number(recent[0]?.count ?? 0) >= 40) {
      return Response.json(
        { error: "Too many submissions right now. Try again in a few minutes." },
        { status: 429 },
      );
    }

    const rows = await sql<{ id: string }>(
      `insert into program_submissions (program_name, x_handle, niche, reward, official_link)
       values ($1, $2, $3, $4, $5)
       returning id::text as id`,
      [
        parsed.value.programName,
        parsed.value.xHandle,
        parsed.value.niche,
        parsed.value.reward,
        parsed.value.officialLink,
      ],
    );

    return Response.json(
      { ok: true, id: rows[0]?.id ?? null },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Could not save that submission. Try again." },
      { status: 500 },
    );
  }
}
