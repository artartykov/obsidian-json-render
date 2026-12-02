# ADR-0003: External state

- accepted - 2026-12-02

## Decision

A block's data notes are the union of its note's `stateFrom` property, a list of wikilinks, and the block's top-level `stateFrom`, an array of note names resolved like wikilinks. Entries resolving to the same file count once. Top-level keys of the `json` code blocks in those notes are the block's external state; the block's own `state` holds the other keys. State changes are written back to the block that owns each key. Changes to a data note update open blocks in place.

The block renders an error and writes nothing if a data note is missing or is the block's own note, a `json` block is not a valid JSON object, or a key appears in more than one place.
