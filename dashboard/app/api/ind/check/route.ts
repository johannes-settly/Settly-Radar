import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { connection } from "next/server";
import { DATA, latestWeek } from "@/lib/push";

const run = promisify(execFile);
const PIPELINE = path.join(DATA, "pipeline");

export async function POST() {
  await connection();
  try {
    const check = await run("python3", [path.join(PIPELINE, "10_ind_check.py")], { cwd: path.join(DATA, ".."), timeout: 120_000 });
    const ind = JSON.parse(check.stdout.trim().split("\n").at(-1) || "{}");
    const week = await latestWeek();
    let rebuilt = false;
    if (ind.new_version && week) {
      await run("python3", [path.join(PIPELINE, "07_radar_week.py"), week.summary.week_of], { cwd: path.join(DATA, ".."), timeout: 300_000 });
      rebuilt = true;
    }
    return Response.json({ ...ind, rebuilt });
  } catch (e) {
    const msg = e instanceof Error && "stderr" in e ? String((e as { stderr: string }).stderr).trim().split("\n").at(-1) : "";
    return Response.json({ error: msg || "The IND check failed. Run python3 data/pipeline/10_ind_check.py to see why." }, { status: 500 });
  }
}
