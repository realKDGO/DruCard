// Bundles the engine tests with esbuild (installed as a dependency of Vite) and runs them in Node.
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const dir = mkdtempSync(join(tmpdir(), "dealt-tests-"));
const out = join(dir, "engine.test.mjs");
try {
  await build({ entryPoints: ["src/__tests__/engine.test.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
  const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
  process.exitCode = r.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
