import { defineChecks } from "@broccoli/checks-contract";
import { restrictedHostCapabilities } from "@broccoli/typescript-contributor/check-contributor";

export default defineChecks(
  restrictedHostCapabilities({
    id: "personal-template-runtime-entry",
    target: { path: "Systems/PersonalTemplate/Api/runtime.ts" },
    allowImports: ["node:path", "node:url"],
    allowGlobals: ["process"],
    reason: "Node CLI entry wrapper resolving package paths and delegating to @broccoli/application.",
  }),
  restrictedHostCapabilities({
    id: "personal-template-vault",
    target: { path: "Systems/PersonalTemplate/Api/vault.ts" },
    allowImports: ["node:crypto", "node:fs/promises", "node:path"],
    reason: "Encrypted local vault storage adapter reading and persisting encrypted credentials on disk.",
  }),
);
