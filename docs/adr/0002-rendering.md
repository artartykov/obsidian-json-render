# ADR-0002: Rendering

- accepted - 2026-12-01

## Decision

`json-render` code blocks are rendered with Vercel json-render. Each block renders inside its own Shadow DOM, styled with Tailwind CSS compiled at build time. Popups render into a separate Shadow DOM attached to the document body. Invalid specs render an error message in the block instead of nothing.
