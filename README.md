# Personal template

`Systems/PersonalTemplate` owns the `@perso/template` workspace package. Its configuration composes Btr Organisation (`@btr/template/configuration`) and Broccoli's default template (`Broccoli`), registers the `personal-vault` contributor, and builds the `/template-catalog/personal.js` browser bundle (`Systems/PersonalTemplate/perso-template-browser.check.ts`).

`npm start` launches the personal application on `localhost:43130` (backed by `~/.Broccoli/PersoTemplate`); `npm start -- --no-browser` starts without opening a browser, `npm stop` stops it, `npm restart` restarts it, and `npm run mcp:register -- "<client name>" <new token file>` registers an MCP client.

Repository dependencies are declared in `.buildspace/config.json` with versioned package declarations in `package.json`. Strict TypeScript checking, unit tests, and Playwright UI checks run through Broccoli's check contributors.
