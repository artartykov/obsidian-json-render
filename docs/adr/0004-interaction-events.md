# ADR-0004: Interaction events

- accepted - 2026-12-02

## Decision

Any element can have `press` and `contextMenu`. Both work with mouse, touch and keyboard: `press` is a click, a tap, Enter or Space, and `contextMenu` is a right click, a long press, Shift+F10 or the menu key. A component that already has one of these events keeps its own. An element bound to `press` or `contextMenu` can be focused with Tab and is announced as a button unless it contains other controls. Other elements are unchanged. Nested controls and nested elements with the same event handle it themselves.
