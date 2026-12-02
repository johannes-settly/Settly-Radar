import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";

const DATA = path.join(process.cwd(), "..", "data");

async function latest(dir: string, re: RegExp) {
  const files = (await readdir(dir)).filter((f) => re.test(f)).sort();
  const f = files.at(-1);
  return f ? JSON.parse(await readFile(path.join(dir, f), "utf8")) : null;
}

export async function GET() {
  await connection();
  try {
    const compare = await latest(path.join(DATA, "radar"), /^compare_\d{4}-\d{2}-\d{2}\.json$/);
    const backtest = await latest(path.join(DATA, "eval"), /^backtest_v0_v1_\d{4}-\d{2}-\d{2}\.json$/);
    if (!compare && !backtest) return Response.json({ error: "missing" }, { status: 404 });
    return Response.json({ compare, backtest });
  } catch {
    return Response.json({ error: "missing" }, { status: 404 });
  }
}
