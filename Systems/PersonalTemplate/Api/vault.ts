import type {
  ApplicationContributor,
  OperationDefinition,
  OperationInvocation,
} from "@broccoli/relational-engine-application/contracts";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, writeFile, type FileHandle } from "node:fs/promises";
import { dirname } from "node:path";
import {
  emptyPersonalProfile,
  parsePersonalProfile,
  parsePersonalProfileSnapshot,
  type PersonalProfile,
  type PersonalProfileSnapshot,
} from "./Template/profile-values.ts";

export { parsePersonalProfile, parsePersonalProfileSnapshot };

const revisionOf = (text: string): string => createHash("sha256").update(text).digest("hex");

/** Create the personal-information storage contributor backed by optimistic-locked JSON on disk. */
export function createPersonalVault({ storagePath }: Readonly<{ storagePath: string }>) {
  async function read(): Promise<PersonalProfileSnapshot> {
    try {
      const text = await readFile(storagePath, "utf8");
      return { values: parsePersonalProfile(JSON.parse(text)), revision: revisionOf(text) };
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        return { values: emptyPersonalProfile(), revision: "missing" };
      }
      throw error;
    }
  }

  async function save(data: PersonalProfile, expectedRevision: string): Promise<PersonalProfileSnapshot> {
    if (typeof expectedRevision !== "string" || !expectedRevision) {
      throw Error("Read personal information before saving; an expected revision is required.");
    }
    const values = parsePersonalProfile(data);
    await mkdir(dirname(storagePath), { recursive: true });
    const lockPath = `${storagePath}.lock`;
    let lock: FileHandle;
    try {
      lock = await open(lockPath, "wx");
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "EEXIST") {
        throw Error("Personal information is being saved elsewhere. Try again after that save finishes.");
      }
      throw error;
    }
    const temporary = `${storagePath}.${randomUUID()}.tmp`;
    try {
      const current = await read();
      if (current.revision !== expectedRevision) {
        throw Error(
          "Personal information changed since it was loaded. Reload it before saving; your edit has not overwritten the newer version.",
        );
      }
      const text = `${JSON.stringify(values, null, 2)}\n`;
      await writeFile(temporary, text, { flag: "wx" });
      await rename(temporary, storagePath);
      return { values, revision: revisionOf(text) };
    } finally {
      try {
        await rm(temporary, { force: true });
      } finally {
        await lock.close();
        await rm(lockPath);
      }
    }
  }

  const output = (data: PersonalProfileSnapshot) => ({ outputs: { result: data } });
  const contributor = {
    id: "personal-vault",
    label: "Personal information",
    contribute() {
      return { componentTypes: [], relationTypes: [], entities: [], relations: [] };
    },
    operationDefinitions() {
      return [
        {
          descriptor: {
            id: "read",
            label: "Read personal information",
            inputs: [],
            outputs: [{ id: "result", label: "Profile snapshot", channel: "data", dataType: "json" }],
          },
          execute: async () => output(await read()),
        },
        {
          descriptor: {
            id: "save",
            label: "Save personal information",
            inputs: [
              {
                id: "profile",
                label: "Profile",
                channel: "data",
                dataType: "json",
                literal: { kind: "json", defaultValue: {} },
              },
              {
                id: "expectedRevision",
                label: "Revision read before editing",
                channel: "data",
                dataType: "string",
                literal: { kind: "string", defaultValue: "" },
              },
            ],
            outputs: [{ id: "result", label: "Saved profile snapshot", channel: "data", dataType: "json" }],
          },
          execute(request: OperationInvocation) {
            const input = request.inputs["profile"];
            const revision = request.inputs["expectedRevision"];
            if (input === undefined) throw Error("Profile requires JSON.");
            if (typeof revision !== "string") throw Error("Expected profile revision is required.");
            return save(parsePersonalProfile(input), revision).then(output);
          },
        },
      ] satisfies readonly OperationDefinition[];
    },
  } satisfies ApplicationContributor;

  return { ...contributor, read, save };
}
