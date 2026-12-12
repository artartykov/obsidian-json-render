# JSON Render guide

The JSON Render plugin for Obsidian renders `json-render` code blocks in notes as interactive UI. This guide describes how to write those blocks. It matches the latest plugin release.

## Block format

A block is a fenced code block with the `json-render` language. Its body is one JSON object:

```json-render
{
  "root": "card",
  "state": { "done": false },
  "elements": {
    "card": {
      "type": "Card",
      "props": { "title": "Today" },
      "children": ["task"]
    },
    "task": {
      "type": "Checkbox",
      "props": { "label": "Water the plants", "name": "done", "checked": { "$bindState": "/done" } }
    }
  }
}
```

Top-level fields:

- `root`: the key of the element to render first.
- `elements`: a map from element keys to elements. Keys are any unique strings.
- `state` (optional): an object with the block's state. See [State](#state).
- `stateFrom` (optional): a non-empty array of note names to load state from. See [Data notes](#data-notes).

Element fields:

- `type`: a component name from [Components](#components).
- `props`: the component's props. Unknown props and values of the wrong type are errors. Props marked optional can be left out.
- `children` (optional): keys of child elements, in order. Only components that accept children render them. Defaults to `[]`.
- `visible` (optional): a condition that shows or hides the element. See [Visibility](#visibility).
- `repeat` (optional): renders the children once per item of a state array. See [Lists](#lists).
- `on` (optional): event bindings. See [Events and actions](#events-and-actions).
- `watch` (optional): actions to run when state changes. See [Watchers](#watchers).

`visible`, `repeat`, `on` and `watch` belong on the element, next to `type` and `props`, never inside `props`.

The body must be strict JSON: no comments and no trailing commas. Every key listed in `children` must exist in `elements`. If anything is invalid, the block shows an "Invalid json-render block" message with the list of errors instead of the UI.

## Checking blocks

After writing or editing a note, check its blocks with the validator from npm. It needs Node.js 22 or later:

```sh
npx -y obsidian-json-render@{{version}} validate path/to/note.md
```

It runs the same checks as the plugin on every `json-render` block in the note and prints each error with the line of the block. It exits with code 1 if a block is invalid or the note has no `json-render` blocks. It does not read data notes, so it cannot report a missing data note or a key defined in more than one place.

To see what a block looks like, render it to a PNG and open the image:

```sh
npx -y obsidian-json-render@{{version}} render path/to/note.md
```

It prints one line per block, `path/to/note.md:<line>: <image path>`. Images go to the system temp folder; pass `--out <dir>` to choose another folder, but keep them out of the vault. Render also reads the data notes, so it reports the errors that validate cannot. Check the image for layout problems: empty areas, cut or crowded text, wrong order, missing items.

The image is an approximation of the plugin in the default light theme, 720px wide. It shows the initial state only: popovers, tooltips and dropdown menus are closed, accordions are collapsed, and a carousel shows its first slides. Dialogs and drawers appear inline when their `openPath` state is `true`.

PNG previews use only embedded image data. For remote URLs, vault paths or missing images, `Avatar` shows initials and `Image` shows its `alt` text. To preview an embedded `Image`, set both `width` and `height`.

## State

`state` is a JSON object. Components read and write it through JSON Pointer paths such as `/done` or `/tasks/0/title`. Do not use dot notation like `/tasks.length`.

When the user changes state, for example by typing in an input or pressing a button bound to `setState`, the plugin writes the new state back into the block's `state` field in the note. Writes happen about half a second after the last change and wait until the user leaves a text field. Put every key the UI reads into the initial state, with a sensible empty value such as `""`, `false` or `[]`.

## Data notes

State can live in other notes, so several blocks can share it and the data stays readable as plain JSON. A data note is any note with one or more `json` code blocks. Each `json` block must be a JSON object, and its top-level keys become state keys of the blocks that use the note:

````markdown
```json
{ "tasks": [{ "id": "1", "title": "Water the plants", "done": false }] }
```
````

Write long IDs as JSON strings, for example `{ "id": "9007199254740993" }`. In data notes, every number must keep its decimal value when JavaScript reads it and writes it back as JSON. Equivalent forms like `1.0` and `10e-1` are fine. The block reports the note, path and line for values that would round (`9007199254740993`, `0.10000000000000001`), overflow (`1e400`) or underflow to zero (`1e-400`). Correct the value in the note yourself. The plugin never adds quotes automatically.

A block uses data notes listed in either of two places:

- the note's `stateFrom` property, a list of wikilinks, for example `stateFrom: ["[[Tasks]]"]` in the frontmatter;
- the block's top-level `stateFrom`, an array of note names resolved like wikilinks, for example `"stateFrom": ["Tasks"]`.

Both lists are combined, and a note listed twice counts once. The plugin writes each external key to the `json` block that currently defines it in its data note. If you move a key between blocks in the same note, pending edits follow it. Moving a key to a different note cancels pending edits for the old session.

Keys that no data note defines, including new keys created at runtime, are written to the block's own `state`. When a data note changes, open blocks update in place.

The block shows an error and writes nothing when a data note does not exist, a data note is the block's own note, a `json` block in a data note is not a valid JSON object, or a key is defined in more than one place, counting the block's own `state`.

```json-render
{
  "stateFrom": ["Tasks"],
  "root": "list",
  "elements": {
    "list": {
      "type": "Stack",
      "props": { "gap": "sm" },
      "repeat": { "statePath": "/tasks", "key": "id" },
      "children": ["task"]
    },
    "task": {
      "type": "Checkbox",
      "props": { "label": { "$item": "title" }, "name": "done", "checked": { "$bindItem": "done" } }
    }
  }
}
```

## Dynamic values

Any prop value can be an expression that is resolved from state:

- `{ "$state": "/path" }` reads the value at a path.
- `{ "$bindState": "/path" }` reads the value and writes user changes back to it. Use it on input props such as `value`, `checked` or `pressed`.
- `{ "$bindItem": "field" }` does the same for a field of the current item inside a [repeat](#lists).
- `{ "$item": "field" }` reads a field of the current item, and `{ "$index": true }` gives the current item's index.
- `{ "$cond": <condition>, "$then": <value>, "$else": <value> }` picks a value by a [condition](#visibility).
- `{ "$template": "Done: ${/count}" }` builds a string. `${/path}` reads from state. Inside a repeat, `${field}` reads from the current item first and then from `/field`.

Read values from state instead of repeating them in props, so the state stays the only source of truth.

## Lists

`repeat` renders an element once as a container and its children once per item of a state array:

```json
{
  "type": "Stack",
  "props": {},
  "repeat": { "statePath": "/tasks", "key": "id" },
  "children": ["task"]
}
```

`key` names an item field with a stable unique value. Inside the children, use `$item`, `$index` and `$bindItem`. An inner repeat can iterate an array of the current item with `"statePath": { "$item": "subtasks" }`. Always use `repeat` for lists stored in state instead of writing one element per item.

To show only matching items, put a `visible` condition with `$item` on the repeated element itself, for example `"visible": { "$item": "done", "eq": false }`.

## Visibility

`visible` takes a condition:

- `{ "$state": "/path" }` is true when the value is truthy.
- `{ "$state": "/path", "eq": "value" }` compares values. The other operators are `neq`, `gt`, `gte`, `lt` and `lte`. Use one operator per condition.
- Adding `"not": true` inverts any condition.
- `{ "$item": "field", ... }` and `{ "$index": true, ... }` work the same way inside a repeat. A condition uses exactly one of `$state`, `$item` and `$index`.
- An array of conditions is true when all of them are true. `{ "$and": [...] }` and `{ "$or": [...] }` combine conditions explicitly.
- `true` and `false` always show or always hide the element.

Tabs render all their children, so give each tab's content a condition on the bound tab value, for example `"visible": { "$state": "/tab", "eq": "notes" }`.

## Events and actions

`on` maps event names to actions. Each component lists the events it supports in [Components](#components):

```json
{
  "type": "Button",
  "props": { "label": "Reset" },
  "on": { "press": { "action": "setState", "params": { "statePath": "/done", "value": false } } }
}
```

An event can also take an array of actions. Action params accept the same expressions as props.

Available actions:

- `setState`: sets the value at `statePath` to `value`.
- `pushState`: appends `value` to the array at `statePath`. Inside `value`, `"$id"` generates a unique ID and `{ "$state": "/path" }` reads state. `clearStatePath` optionally resets a path to `""` afterwards, which is useful for an input.
- `removeState`: removes the item at `index` from the array at `statePath`. Inside a repeat, use `{ "$index": true }` for the index.
- `validateForm`: runs the `checks` of all form fields and writes `{ "valid": boolean, "errors": { ... } }` to `statePath`, which defaults to `/formValidation`.

```json-render
{
  "root": "todo",
  "state": { "draft": "", "todos": [] },
  "elements": {
    "todo": { "type": "Card", "props": { "title": "Todo" }, "children": ["add", "list"] },
    "add": { "type": "Stack", "props": { "direction": "horizontal" }, "children": ["input", "button"] },
    "input": {
      "type": "Input",
      "props": { "label": "New task", "name": "draft", "value": { "$bindState": "/draft" } }
    },
    "button": {
      "type": "Button",
      "props": { "label": "Add" },
      "on": {
        "press": {
          "action": "pushState",
          "params": {
            "statePath": "/todos",
            "value": { "id": "$id", "title": { "$state": "/draft" }, "done": false },
            "clearStatePath": "/draft"
          }
        }
      }
    },
    "list": {
      "type": "Stack",
      "props": { "gap": "sm" },
      "repeat": { "statePath": "/todos", "key": "id" },
      "children": ["row"]
    },
    "row": {
      "type": "Stack",
      "props": { "direction": "horizontal", "align": "center", "justify": "between" },
      "children": ["check", "remove"]
    },
    "check": {
      "type": "Checkbox",
      "props": { "label": { "$item": "title" }, "name": "done", "checked": { "$bindItem": "done" } }
    },
    "remove": {
      "type": "Button",
      "props": { "label": "Remove", "variant": "secondary" },
      "on": {
        "press": {
          "action": "removeState",
          "params": { "statePath": "/todos", "index": { "$index": true } }
        }
      }
    }
  }
}
```

## Watchers

`watch` maps state paths to actions that run when the value at the path changes. They do not run on the first render:

```json
{
  "type": "Select",
  "props": {
    "label": "Project",
    "name": "project",
    "options": ["Home", "Work"],
    "value": { "$bindState": "/project" }
  },
  "watch": { "/project": { "action": "setState", "params": { "statePath": "/page", "value": 1 } } }
}
```

## Validation

Form components with a `checks` prop validate their value. Each check is `{ "type": "<name>", "message": "<text>", "args": { ... } }`, and the component's value prop must use `$bindState` or `$bindItem`. `validateOn` sets when checks run: `change`, `blur` or `submit`.

Check types: `required`, `email`, `url`, `numeric`, `minLength` and `maxLength` (`args.min`, `args.max`), `min` and `max` (`args.min`, `args.max`), `pattern` (`args.pattern`, a regular expression), `matches` or `equalTo`, `lessThan` and `greaterThan` (`args.other`, for example `{ "$state": "/password" }`), and `requiredIf` (`args.field`).

## Styling

Each block renders inside its own shadow DOM, so CSS snippets and the note's styles do not reach it. Components use the colors and sizes of the current Obsidian theme. Prefer component props such as `variant`, `gap` and `size` for appearance.

`Stack`, `Card` and `Grid` also take a `className` with space-separated utility classes. Only the classes below work. In a pattern, `{a,b}` means one of the options, and an empty option means that part can be left out, so `{hover:,}opacity-{50,75}` stands for `opacity-50`, `opacity-75`, `hover:opacity-50` and `hover:opacity-75`. `@md:` applies when the block is at least 28rem wide, and `@max-md:` when it is narrower.

{{utilities}}

## Components

Only these components exist. Props marked optional can be left out.

{{components}}
