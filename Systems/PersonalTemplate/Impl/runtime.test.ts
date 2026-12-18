import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { resolveApplicationEntrypoint } from "@broccoli/application/runtime";
import { start as startCompiled } from "@perso/template/runtime";

const PERSO_REPO_ROOT = path.resolve(fileURLToPath(new URL(import.meta.url.endsWith(".ts") ? "../../../" : "../../../../", import.meta.url)));

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

test("PersoTemplate root manifest targets compiled Systems/PersonalTemplate/dist/Api/runtime.js and compiled runtime resolves repo root", async (t) => {
  const pkgRaw: unknown = JSON.parse(await readFile(path.join(PERSO_REPO_ROOT, "package.json"), "utf8"));
  assert.ok(isPlainRecord(pkgRaw) && isPlainRecord(pkgRaw["scripts"]));
  assert.ok(isPlainRecord(pkgRaw["broccoli"]) && isPlainRecord(pkgRaw["broccoli"]["preview"]));
  assert.equal(pkgRaw["scripts"]["build"], "tsc -b tsconfig.json");
  assert.equal(pkgRaw["scripts"]["start"], "node Systems/PersonalTemplate/dist/Api/runtime.js start");
  assert.equal(pkgRaw["scripts"]["stop"], "node Systems/PersonalTemplate/dist/Api/runtime.js stop");
  assert.equal(pkgRaw["scripts"]["restart"], "node Systems/PersonalTemplate/dist/Api/runtime.js restart");
  assert.equal(pkgRaw["scripts"]["mcp:register"], "node Systems/PersonalTemplate/dist/Api/runtime.js register-mcp-client");
  assert.equal(pkgRaw["broccoli"]["preview"]["module"], "Systems/PersonalTemplate/dist/Api/runtime.js");

  const compiledEntry = resolveApplicationEntrypoint(PERSO_REPO_ROOT);
  const expectedEntry = path.join(PERSO_REPO_ROOT, "Systems", "PersonalTemplate", "dist", "Api", "runtime.js");
  assert.equal(compiledEntry, expectedEntry);
  assert.equal(existsSync(compiledEntry), true);

  const sandbox = await mkdtemp(path.join(os.tmpdir(), "perso-unbuilt-"));
  t.after(() => rm(sandbox, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  await writeFile(path.join(sandbox, "package.json"), JSON.stringify(pkgRaw, null, 2));
  assert.throws(() => resolveApplicationEntrypoint(sandbox), /Compiled application entrypoint .* was not found/);

  const store = path.join(sandbox, "store");
  const control = path.join(store, "launcher");
  const stopOutput = await new Promise<string>((resolve, reject: (reason: unknown) => void) => {
    execFile(
      process.execPath,
      [compiledEntry, "stop"],
      { env: { ...process.env, BROCCOLI_DATA: store, BROCCOLI_CONTROL: control }, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) reject(Error(`${error.message}\n${stderr}`));
        else resolve(stdout);
      },
    );
  });
  assert.match(stopOutput, /not running/i);

  let observedRoot: string | undefined;
  const compiledRuntime = await startCompiled({
    home: sandbox,
    store: path.join(sandbox, "compiled-runtime"),
    port: 0,
    previewRuntime: true,
    adapter: {
      models: [],
      create: async () => {
        throw Error("Startup test must not invoke an agent.");
      },
    },
    configure: (cfg, context) => {
      observedRoot = context.root;
      return cfg;
    },
  });
  try {
    assert.equal(path.resolve(observedRoot ?? ""), PERSO_REPO_ROOT);
    const persoSpace = compiledRuntime.harness.catalog.data.buildspaces.find((item) => item.templateId === "personal");
    assert.ok(persoSpace);
    const scopeRepos = compiledRuntime.harness.workspace(compiledRuntime.harness.scope(persoSpace.sessionId)).repositories;
    assert.equal(path.resolve(scopeRepos[0]?.root ?? ""), PERSO_REPO_ROOT);
  } finally {
    await compiledRuntime.close({ force: true });
  }
});
