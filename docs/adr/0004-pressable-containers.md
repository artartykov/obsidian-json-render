# ADR-0004: Pressable containers

- accepted - 2026-12-02

## Decision

`Stack`, `Card`, `Grid` and `Collapsible` can have `press`. It works with mouse, touch and keyboard: a click, a tap, Enter or Space. An element bound to `press` can be focused with Tab and is announced as a button unless it contains other controls. Other elements are unchanged. Nested controls and nested elements with `press` handle it themselves.
