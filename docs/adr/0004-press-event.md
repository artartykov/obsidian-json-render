# ADR-0004: Press event

- accepted - 2026-12-02

## Decision

Any element can have `press`. It works with mouse, touch and keyboard: a click, a tap, Enter or Space. A component that already has `press` keeps its own. An element bound to `press` can be focused with Tab and is announced as a button unless it contains other controls. Other elements are unchanged. Nested controls and nested elements with `press` handle it themselves.
