# ADR-0003: UI style

- accepted - 2026-12-01

## Decision

Rendered components look native to Obsidian and follow the active theme. Use Obsidian's own elements and classes where they exist, and Obsidian CSS variables for everything else. All styles live in `styles.css` under the `json-render-` class prefix; no inline styles or CSS-in-JS. Specs choose appearance through component props such as `variant` and `color`, never through raw CSS. Invalid specs render an error message in the block instead of nothing.
