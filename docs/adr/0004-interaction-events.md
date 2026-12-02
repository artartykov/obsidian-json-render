# ADR-0004: Interaction events

- accepted - 2026-12-02

## Decision

Every element can emit interaction events. An event is added only if mouse, touch and keyboard can all fire it. An event never takes a gesture the element already uses. Only the innermost bound element fires. A bound element is focusable and announced as interactive; an unbound one behaves as before.
