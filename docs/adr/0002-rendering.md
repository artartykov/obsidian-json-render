# ADR-0002: Rendering

- accepted - 2026-12-01

## Decision

`json-render` code blocks are rendered with Vercel json-render. The plugin defines its own component catalog instead of using a prebuilt library. State changes made through interactive components are saved back to the note, in the block's `state` field.
