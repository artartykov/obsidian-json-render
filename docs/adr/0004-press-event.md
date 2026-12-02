# ADR-0004: Press event

- accepted - 2026-12-02

## Decision

An element can have `press` unless its component has events of its own, such as `change`. It works with mouse, touch and keyboard: a click, a tap, Enter or Space. An element bound to `press` can be focused with Tab and is announced as a button unless it contains other controls. Other elements are unchanged. Nested controls and nested elements with `press` handle it themselves.
