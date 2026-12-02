import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";

const DIR = path.join(process.cwd(), "..", "data", "radar");

export async function GET() {
  await connection();
  try {
    const files = (await readdir(DIR)).filter((f) => /^radar_week_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    const latest = files.at(-1);
    if (!latest) return Response.json({ error: "missing" }, { status: 404 });
    return new Response(await readFile(path.join(DIR, latest), "utf8"), { headers: { "content-type": "application/json" } });
  } catch {
    return Response.json({ error: "missing" }, { status: 404 });
  }
}
