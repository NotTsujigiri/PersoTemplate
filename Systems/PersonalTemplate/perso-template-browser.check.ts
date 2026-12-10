import { browserBundle } from "@broccoli/esbuild-contributor";

export default browserBundle({
  name: "perso-template-browser",
  propagate: false,
  entries: {
    "template-catalog/personal": "@perso/template",
  },
  outDir: "./dist/browser",
});
