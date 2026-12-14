import { type OperationInvocation } from "@broccoli/relational-engine-application/contracts";
import { parseApplicationResponse, type ApplicationRequest } from "@broccoli/relational-engine-bridge";
import { start } from "@broccoli/application/runtime";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { composePersonalConfiguration } from "../Api/configuration.ts";
import { parsePersonalProfileSnapshot } from "../Api/vault.ts";

async function invoke(origin: string, token: string, invocation: OperationInvocation): Promise<unknown> {
  const request: ApplicationRequest = { kind: "invoke", invocation };
  const response = await fetch(`${origin}/engine`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const value: unknown = await response.json();
  if (!response.ok) throw Error(`Engine request failed: ${JSON.stringify(value)}`);
  const parsed = parseApplicationResponse(value, request);
  if (parsed.kind !== "invoke") throw Error("Expected an operation result.");
  if (!("result" in parsed.result.outputs)) throw Error("Expected data result.");
  return parsed.result.outputs["result"];
}

test("personal information saved in a preview stays out of production", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "perso-preview-"));
  const root = path.join(directory, "repository");
  await mkdir(root);
  const app = await start({
    root,
    store: path.join(directory, "runtime"),
    port: 0,
    configure: (base, context) =>
      composePersonalConfiguration(base, {
        profilePath: path.join(context.storageDirectory, "profile.json"),
      }),
    adapter: {
      models: [],
      create: async () => {
        throw Error("Agent execution is outside this test.");
      },
    },
  });
  try {
    const previews = app.previews;
    if (!previews) throw Error("The application has no preview manager.");
    const preview = await previews.create();
    const initial = parsePersonalProfileSnapshot(
      await invoke(preview.origin, preview.app.token, { operationId: "personal-vault.read", inputs: {} }),
    );
    const saved = parsePersonalProfileSnapshot(
      await invoke(preview.origin, preview.app.token, {
        operationId: "personal-vault.save",
        inputs: { profile: { ...initial.values, experience: ["Preview only"] }, expectedRevision: initial.revision },
      }),
    );
    assert.deepEqual(saved.values.experience, ["Preview only"]);
    const original = parsePersonalProfileSnapshot(
      await invoke(new URL(app.url).origin, app.token, { operationId: "personal-vault.read", inputs: {} }),
    );
    assert.notDeepEqual(original.values.experience, ["Preview only"]);
  } finally {
    await app.close();
    await rm(directory, { recursive: true, force: true });
  }
});
