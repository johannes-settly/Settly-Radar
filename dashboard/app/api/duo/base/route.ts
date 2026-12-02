import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { connection, type NextRequest } from "next/server";
import { DATA } from "@/lib/push";

export async function GET(request: NextRequest) {
  await connection();
  const list = request.nextUrl.searchParams.get("list") ?? "";
  if (!/^(ind_\d{1,2}|foreign|presponsor)$/.test(list)) return Response.json({ error: "Unknown list." }, { status: 400 });
  const files = (await readdir(path.join(DATA, "radar"))).filter((f) => new RegExp(`^duo_base_${list}_\\d{4}-\\d{2}-\\d{2}\\.csv$`).test(f)).sort();
  const f = files.at(-1);
  if (!f) return Response.json({ error: "Build the base lists first: python3 data/pipeline/11_base_list.py" }, { status: 404 });
  return new Response(await readFile(path.join(DATA, "radar", f), "utf8"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${f}"` },
  });
}
