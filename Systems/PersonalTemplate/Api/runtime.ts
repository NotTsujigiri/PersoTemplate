import path from "node:path";
import { fileURLToPath } from "node:url";
import { runApplicationCommand } from "@broccoli/application/node-entry";
import {
  startTemplateApplication,
  type ApplicationRuntime,
  type TemplateApplicationOptions,
} from "@broccoli/application/runtime";
import { composePersonalConfiguration } from "./configuration.ts";

/** The repository this application starts from: `npm start` runs in PersoTemplate's root. */
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const template = "PersoTemplate";

/** Start the personal application: the Broccoli default template, Btr Organisation, and Perso with the user's private space. */
export function start(options: Omit<TemplateApplicationOptions, "template"> = {}): Promise<ApplicationRuntime> {
  const inheritedReady = options.browserReady;
  const configure = options.configure;
  return startTemplateApplication({
    ...options,
    template,
    root: options.root ?? root,
    browserReady: async (page) => {
      await page.waitForFunction(
        () =>
          ![...document.querySelectorAll('[aria-label="Personal information"]')].some(
            (node) => node.textContent === "Loading personal information…",
          ),
        null,
        { timeout: 20000 },
      );
      await inheritedReady?.(page);
    },
    configure: (base, context) => {
      const configured = composePersonalConfiguration(base, {
        profilePath: path.join(context.storageDirectory, "personal-information.json"),
      });
      return configure ? configure(configured, context) : configured;
    },
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runApplicationCommand(start, { template, root, port: 43130 }, process.argv.slice(2));
}
