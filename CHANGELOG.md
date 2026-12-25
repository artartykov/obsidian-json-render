# Changelog

## [0.12.0](https://github.com/artartykov/obsidian-json-render/compare/0.11.0...0.12.0) (2026-12-25)


### Features

* add funnel, scatter and waffle charts ([#55](https://github.com/artartykov/obsidian-json-render/issues/55)) ([3be9a1c](https://github.com/artartykov/obsidian-json-render/commit/3be9a1c9f9ffc28a5ab0cd80bf5991e1e42d292a))
* add gauge, sparkline, heatmap and gantt components ([#53](https://github.com/artartykov/obsidian-json-render/issues/53)) ([a1dd0e5](https://github.com/artartykov/obsidian-json-render/commit/a1dd0e5dce644560f172bd801f3e60cb28779cb9))
* add radar and waterfall charts ([#54](https://github.com/artartykov/obsidian-json-render/issues/54)) ([ad7c24d](https://github.com/artartykov/obsidian-json-render/commit/ad7c24d7887da16a20323117a36801a1edcec173))
* add stacked, horizontal, donut and composed charts ([#51](https://github.com/artartykov/obsidian-json-render/issues/51)) ([a32229f](https://github.com/artartykov/obsidian-json-render/commit/a32229fa1c6fb4209fdb8575f01d8f4b6ad3cad1))
* style form controls like Obsidian ([#122](https://github.com/artartykov/obsidian-json-render/issues/122)) ([ba81036](https://github.com/artartykov/obsidian-json-render/commit/ba81036e228b71a6da08814cb113ca2882935a70)), closes [#36](https://github.com/artartykov/obsidian-json-render/issues/36)
* style popups like Obsidian menus and modals ([#123](https://github.com/artartykov/obsidian-json-render/issues/123)) ([4c268ff](https://github.com/artartykov/obsidian-json-render/commit/4c268ff10d3503ed305a721d9949260f19027edb)), closes [#37](https://github.com/artartykov/obsidian-json-render/issues/37)


### Bug Fixes

* apply item visibility filters to repeated children in PNG previews ([#103](https://github.com/artartykov/obsidian-json-render/issues/103)) ([87e3fa6](https://github.com/artartykov/obsidian-json-render/commit/87e3fa61cac0a2d87c99084fb5f6f6855be2a5b0))
* associate repeated form labels with their own controls ([#92](https://github.com/artartykov/obsidian-json-render/issues/92)) ([646ac6c](https://github.com/artartykov/obsidian-json-render/commit/646ac6cbb56dc31ee16c3bb957059435f46f89b1))
* bound pagination and validate grid columns in both renderers ([#94](https://github.com/artartykov/obsidian-json-render/issues/94)) ([f5f1a98](https://github.com/artartykov/obsidian-json-render/commit/f5f1a98f949ff3e7b78dc8c5ec266f8e75310e68))
* cancel pending writes when data ownership changes ([#88](https://github.com/artartykov/obsidian-json-render/issues/88)) ([f40caff](https://github.com/artartykov/obsidian-json-render/commit/f40caffd391a07c7db60cf1914e0ebaad631fd96))
* follow Obsidian theme colors in blocks and popups ([#97](https://github.com/artartykov/obsidian-json-render/issues/97)) ([c94b59b](https://github.com/artartykov/obsidian-json-render/commit/c94b59bf0eee3293ba7a96474b339995b42658b2))
* follow Obsidian typography in blocks and popups ([#104](https://github.com/artartykov/obsidian-json-render/issues/104)) ([2752780](https://github.com/artartykov/obsidian-json-render/commit/2752780f2e7df56e3f3d2514693e941a9e441bff))
* honor defaultValue for unset bound tabs ([#93](https://github.com/artartykov/obsidian-json-render/issues/93)) ([254195b](https://github.com/artartykov/obsidian-json-render/commit/254195b4bd595520fefe2ed6f74f837759377dda))
* honor initial selections in radio, slider, button and toggle groups ([#112](https://github.com/artartykov/obsidian-json-render/issues/112)) ([896abb1](https://github.com/artartykov/obsidian-json-render/commit/896abb12c1b34cf53bddff216a6f230f7b6f229b))
* honor initial values in unbound form fields ([#102](https://github.com/artartykov/obsidian-json-render/issues/102)) ([33d59ca](https://github.com/artartykov/obsidian-json-render/commit/33d59ca1df2435084e62d1f654982a60fce8df4d))
* isolate catalog browser startup from interaction deadlines ([#111](https://github.com/artartykov/obsidian-json-render/issues/111)) ([3291323](https://github.com/artartykov/obsidian-json-render/commit/3291323a493f754e0c0be12eb48aaf2c40da0368))
* keep avatar and image PNG previews offline ([#96](https://github.com/artartykov/obsidian-json-render/issues/96)) ([8c0e49c](https://github.com/artartykov/obsidian-json-render/commit/8c0e49cd55701da644bdd7aff1196cfe542ba770))
* mount blocks only in the shown view mode ([#61](https://github.com/artartykov/obsidian-json-render/issues/61)) ([5d1a874](https://github.com/artartykov/obsidian-json-render/commit/5d1a874fa6aa0ad71c7f69450b9030fb95232d11))
* preserve empty string options in Radio and Select ([#108](https://github.com/artartykov/obsidian-json-render/issues/108)) ([0e0af57](https://github.com/artartykov/obsidian-json-render/commit/0e0af57f636ff8e3a2ae9d37404f08e2f68e3d69))
* preserve empty strings in bound single toggle groups ([#106](https://github.com/artartykov/obsidian-json-render/issues/106)) ([ba2e24b](https://github.com/artartykov/obsidian-json-render/commit/ba2e24b88c9ab3d3072557bbcea005e517ffb468))
* preserve multiple toggle group values ([#91](https://github.com/artartykov/obsidian-json-render/issues/91)) ([d00c0bd](https://github.com/artartykov/obsidian-json-render/commit/d00c0bdb37fd54c59cba6ee54f552aaf2299b980))
* preserve unsaved edits after failed vault writes ([#113](https://github.com/artartykov/obsidian-json-render/issues/113)) ([74926fe](https://github.com/artartykov/obsidian-json-render/commit/74926fe5cead57c552e4433f21ff9f877d65d2fb))
* prevent PNG output collisions and isolate CLI batch failures ([#95](https://github.com/artartykov/obsidian-json-render/issues/95)) ([e55820a](https://github.com/artartykov/obsidian-json-render/commit/e55820a38dd13d887c99590e6e3a494a4bb2c0a8))
* protect shared state from concurrent edits and late refreshes ([#114](https://github.com/artartykov/obsidian-json-render/issues/114)) ([c70b2d0](https://github.com/artartykov/obsidian-json-render/commit/c70b2d0ba01e607a88b73b9f72aebc3e31b9f5dc))
* refresh the CLI guide and preserve numeric constraints ([#89](https://github.com/artartykov/obsidian-json-render/issues/89)) ([317581a](https://github.com/artartykov/obsidian-json-render/commit/317581a9f565f585ed3b46b89fea8778ed2eb183))
* reject cyclic child references and malformed repeats ([#90](https://github.com/artartykov/obsidian-json-render/issues/90)) ([717418f](https://github.com/artartykov/obsidian-json-render/commit/717418f505adfb51afab739f246b762b3520f070))
* reject invalid inline state and duplicate JSON properties ([#115](https://github.com/artartykov/obsidian-json-render/issues/115)) ([2dc5e6c](https://github.com/artartykov/obsidian-json-render/commit/2dc5e6c6277a60eb8849de49e310b8de4273b316))
* release both carousel event listeners on cleanup ([#101](https://github.com/artartykov/obsidian-json-render/issues/101)) ([85e6b6d](https://github.com/artartykov/obsidian-json-render/commit/85e6b6d536c0ce74d02a43d65e5b9d454b83e3d0))
* respect container sizing and overlay descriptions in PNG previews ([#120](https://github.com/artartykov/obsidian-json-render/issues/120)) ([7a6765b](https://github.com/artartykov/obsidian-json-render/commit/7a6765bc90f5f78b1977c2839bcf7765e1f8fb58)), closes [#83](https://github.com/artartykov/obsidian-json-render/issues/83)
* stabilize the repeated labels browser test in CI ([#107](https://github.com/artartykov/obsidian-json-render/issues/107)) ([2cc97ad](https://github.com/artartykov/obsidian-json-render/commit/2cc97ad3b35072156d49946981b751ba6f4ecfb8))
* validate bound toggles, Radio and Select on blur ([#110](https://github.com/artartykov/obsidian-json-render/issues/110)) ([52036b5](https://github.com/artartykov/obsidian-json-render/commit/52036b5e4f85bb4935c06e28e9f5a9b346d1548a))
* validate dynamic expressions and report incompatible resolved props ([#119](https://github.com/artartykov/obsidian-json-render/issues/119)) ([382ca48](https://github.com/artartykov/obsidian-json-render/commit/382ca4837056ce9423d43952ed6380a39cba2ca0)), closes [#73](https://github.com/artartykov/obsidian-json-render/issues/73)
* validate event bindings, watcher actions and form check names ([#121](https://github.com/artartykov/obsidian-json-render/issues/121)) ([7df1665](https://github.com/artartykov/obsidian-json-render/commit/7df1665998b6f52a103b05511720107e5a06842e)), closes [#74](https://github.com/artartykov/obsidian-json-render/issues/74)
* validate inline repeats and stateFrom frontmatter in the CLI ([#124](https://github.com/artartykov/obsidian-json-render/issues/124)) ([f0baf8f](https://github.com/artartykov/obsidian-json-render/commit/f0baf8f293c202165b7eac0a968283e60954f7ac)), closes [#78](https://github.com/artartykov/obsidian-json-render/issues/78)
* verify preview highlights and exclude fixture styles ([#99](https://github.com/artartykov/obsidian-json-render/issues/99)) ([b26fe07](https://github.com/artartykov/obsidian-json-render/commit/b26fe07b60849ef623a369e47a9b138b7918f97c))

## [0.11.0](https://github.com/artartykov/obsidian-json-render/compare/0.10.1...0.11.0) (2026-12-07)


### Features

* add Chart, DataTable, Calendar, DatePicker and Combobox components ([#48](https://github.com/artartykov/obsidian-json-render/issues/48)) ([8b16f67](https://github.com/artartykov/obsidian-json-render/commit/8b16f67ff93e680d7d018f093316fcc0714f587b))

## [0.10.1](https://github.com/artartykov/obsidian-json-render/compare/0.10.0...0.10.1) (2026-12-06)


### Bug Fixes

* print usage for --help after a command ([#46](https://github.com/artartykov/obsidian-json-render/issues/46)) ([80e6c6c](https://github.com/artartykov/obsidian-json-render/commit/80e6c6c512c991853d63adbd9f61ebc430d721e5))

## [0.10.0](https://github.com/artartykov/obsidian-json-render/compare/0.9.0...0.10.0) (2026-12-06)


### Features

* add a render command to the CLI ([#44](https://github.com/artartykov/obsidian-json-render/issues/44)) ([fbb87f7](https://github.com/artartykov/obsidian-json-render/commit/fbb87f7065288641f2b74d9169878307fa40a343))


### Bug Fixes

* use the correct github-actions bot email ([#42](https://github.com/artartykov/obsidian-json-render/issues/42)) ([ff8f600](https://github.com/artartykov/obsidian-json-render/commit/ff8f600eb169af8edee431873923f3e46f2a4d6d))

## [0.9.0](https://github.com/artartykov/obsidian-json-render/compare/0.8.0...0.9.0) (2026-12-06)


### Features

* add a guide command to the CLI ([#40](https://github.com/artartykov/obsidian-json-render/issues/40)) ([670656a](https://github.com/artartykov/obsidian-json-render/commit/670656a8d4749940d8ff6c315c6420544e937a92))

## [0.8.0](https://github.com/artartykov/obsidian-json-render/compare/0.7.0...0.8.0) (2026-12-06)


### Features

* publish a validate CLI to npm ([#38](https://github.com/artartykov/obsidian-json-render/issues/38)) ([281bcf7](https://github.com/artartykov/obsidian-json-render/commit/281bcf7feb28e1e60a5fab044db5756565d44a64))

## [0.7.0](https://github.com/artartykov/obsidian-json-render/compare/0.6.0...0.7.0) (2026-12-04)


### Features

* publish an LLM guide with each release ([#30](https://github.com/artartykov/obsidian-json-render/issues/30)) ([a164d82](https://github.com/artartykov/obsidian-json-render/commit/a164d82d0c659d48db00bd1b242faff5e8948fc2))

## [0.6.0](https://github.com/artartykov/obsidian-json-render/compare/0.5.0...0.6.0) (2026-12-04)


### Features

* add a size prop to Checkbox, Radio and Switch ([#25](https://github.com/artartykov/obsidian-json-render/issues/25)) ([6693a09](https://github.com/artartykov/obsidian-json-render/commit/6693a09824d942c478f0904c4bd2cfa01b0f098d))
* support a documented set of utility classes in className ([#24](https://github.com/artartykov/obsidian-json-render/issues/24)) ([d9a0bb7](https://github.com/artartykov/obsidian-json-render/commit/d9a0bb7da4443965020073ba8c87249e7235c72e))

## [0.5.0](https://github.com/artartykov/obsidian-json-render/compare/0.4.0...0.5.0) (2026-12-03)


### Features

* make Stack, Card and Grid pressable ([#20](https://github.com/artartykov/obsidian-json-render/issues/20)) ([4b22128](https://github.com/artartykov/obsidian-json-render/commit/4b22128837445a4f1a12f8e7f6a47b0b89a4a6d8))

## [0.4.0](https://github.com/artartykov/obsidian-json-render/compare/0.3.0...0.4.0) (2026-12-02)


### Features

* load block state from json blocks in other notes ([#10](https://github.com/artartykov/obsidian-json-render/issues/10)) ([f427a2c](https://github.com/artartykov/obsidian-json-render/commit/f427a2c06617a7756b79c5819376da1fe8d394a8))

## [0.3.0](https://github.com/artartykov/obsidian-json-render/compare/0.2.0...0.3.0) (2026-12-02)


### Features

* hand off live blocks across re-renders after state writes ([#8](https://github.com/artartykov/obsidian-json-render/issues/8)) ([db77a06](https://github.com/artartykov/obsidian-json-render/commit/db77a06f20dcb7fe00f9c679be9f763c7bcb6407))

## [0.2.0](https://github.com/artartykov/obsidian-json-render/compare/0.1.1...0.2.0) (2026-12-01)


### Features

* render blocks with the json-render shadcn catalog in shadow dom ([#6](https://github.com/artartykov/obsidian-json-render/issues/6)) ([4160566](https://github.com/artartykov/obsidian-json-render/commit/4160566c85f474c8ced8486a6222f45c7b43e85c))

## [0.1.1](https://github.com/artartykov/obsidian-json-render/compare/0.1.0...0.1.1) (2026-12-01)


### Bug Fixes

* remove comments from code and forbid them via lint ([#3](https://github.com/artartykov/obsidian-json-render/issues/3)) ([96f4527](https://github.com/artartykov/obsidian-json-render/commit/96f45271a380567a63ccdbc8f5f61e61a4fb8092))
