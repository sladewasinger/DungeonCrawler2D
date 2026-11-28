/** Runs ruff against tools/ using ruff, python -m ruff, or python3 -m ruff. */
import { spawnSync } from "node:child_process";

const CANDIDATES = [
  ["ruff", ["check", "tools/"]],
  ["python", ["-m", "ruff", "check", "tools/"]],
  ["python3", ["-m", "ruff", "check", "tools/"]],
];

function isMissingRunner(res) {
  if (res.error) return true;
  const err = `${res.stderr ?? ""}`;
  return err.includes("No module named ruff") || err.includes("Python was not found");
}

function runCandidate([cmd, args]) {
  const res = spawnSync(cmd, args, { encoding: "utf8" });
  if (isMissingRunner(res)) return null;
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return res.status ?? 1;
}

function main() {
  for (const candidate of CANDIDATES) {
    const code = runCandidate(candidate);
    if (code !== null) process.exit(code);
  }
  console.error("[lint:python] Missing 'ruff'. Install ruff==0.9.9: python -m pip install ruff==0.9.9");
  process.exit(1);
}

main();
