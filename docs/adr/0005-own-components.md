# ADR-0005: Own components

The plugin defines its own components instead of using `@json-render/shadcn`. They are styled with Tailwind CSS and Obsidian's CSS variables and render popups into the popup Shadow DOM.

Components follow the theme only through Obsidian's variables. No theme or snippet selectors are brought into the Shadow DOM.

The Tailwind stylesheet is the only place that names Obsidian variables. It maps them to the plugin's semantic tokens under names that do not collide with Obsidian's. Components use only these tokens. The public `className` tokens are a subset of them and keep their names.

A component with an Obsidian counterpart matches its look and states. Other components, as well as scrollbars, selection, placeholders and the caret, are built from the same tokens.

Only popups have a solid background. Text uses the note's font and size. Controls use the note's font and Obsidian's control sizes. Popups use the interface font and sizes and take variables from `body`, so they always look like the interface.

On mobile, components use Obsidian's mobile sizes but not its mobile menus and modals.

The PNG renderer uses the token values of Obsidian's default light theme, kept next to the token mapping.
