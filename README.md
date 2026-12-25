# obsidian-json-render

Render JSON as interactive UI components in Obsidian

## Popup appearance

Menus, popovers, tooltips, dialogs and drawers inherit Obsidian’s interface fonts and theme variables from the document `body`. CSS overrides scoped to a note apply only inside that note. To customize popups, set the variables on `body`.

## Validating notes

The `obsidian-json-render` npm package checks `json-render` blocks without Obsidian, the same way the plugin does:

```sh
npx -y obsidian-json-render validate note.md
```

It can also render each block to a PNG preview, so you can see the result without opening Obsidian:

```sh
npx -y obsidian-json-render render note.md
```

## Using with an AI agent

The package also prints the guide for writing `json-render` blocks. Add this to the agent instructions in your vault, for example `AGENTS.md` or `CLAUDE.md`:

```md
Before writing or editing a `json-render` block:

1. Read `version` from `.obsidian/plugins/obsidian-json-render/manifest.json`.
2. Run `npx -y obsidian-json-render@<version> guide` and follow the guide it prints.
3. After editing, run `npx -y obsidian-json-render@<version> validate <note.md>` and fix every error.
4. Run `npx -y obsidian-json-render@<version> render <note.md>`, open each image it prints, and fix layout problems.
```

Using the plugin's version keeps the guide, the validator and the preview in sync with the installed plugin.

## Running tests

Run `pnpm test` with Google Chrome installed or Chromium available at `/usr/bin/chromium`. The form label test runs headlessly in a real browser.
