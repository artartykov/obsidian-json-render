# obsidian-json-render

Render JSON as interactive UI components in Obsidian

## Validating notes

The `obsidian-json-render` npm package checks `json-render` blocks without Obsidian, the same way the plugin does:

```sh
npx -y obsidian-json-render validate note.md
```

## Using with an AI agent

The package also prints the guide for writing `json-render` blocks. Add this to the agent instructions in your vault, for example `AGENTS.md` or `CLAUDE.md`:

```md
Before writing or editing a `json-render` block:

1. Read `version` from `.obsidian/plugins/obsidian-json-render/manifest.json`.
2. Run `npx -y obsidian-json-render@<version> guide` and follow the guide it prints.
3. After editing, run `npx -y obsidian-json-render@<version> validate <note.md>` and fix every error.
```

Using the plugin's version keeps the guide and the validator in sync with the installed plugin.
