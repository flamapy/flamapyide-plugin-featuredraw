# FeatureDraw plugin for the flamapy IDE

Adds a **Draw** tab to [flamapy-ide](https://github.com/flamapy/flamapy-ide): the model of the
editor on the canvas of [FeatureDraw](https://github.com/diverso-lab/featuredraw), by David Romero.

- flamapy reads the model, so everything it accepts can be drawn: groups, cardinalities, types,
  attributes and constraints.
- Run an operation of the IDE and see its result in the drawing: dead features in red, false
  optional ones in orange, and other lists of features (core, leaf, a configuration...) in
  green. **Go to** shows them in a large model. The marks go when the model changes.
- Move the boxes and search features. The IDE remembers where you put them.
- Export to SVG, PNG, JPG and PDF, with a legend and the constraints.
- The model itself is changed in the editor of the IDE.

## Use it

In the IDE, open the Plugins view (puzzle icon), allow loading plugins from a URL, and load:

```
https://www.flamapy.org/flamapyide-plugin-featuredraw/featuredraw.js
```

The plugin needs version 1.2 of the IDE's plugin API, which the
[preview of the IDE](https://ide-preview.flamapy.org/) has since `v3.1.0.dev0`. An older IDE says so
in the Plugins view.

## Build it

```bash
git clone --recurse-submodules https://github.com/flamapy/flamapyide-plugin-featuredraw.git
cd flamapyide-plugin-featuredraw
npm install
npm test
npm run build   # writes dist/
npm run serve   # serves it at http://localhost:4180/featuredraw.js
```

Load that address in the IDE in the same way. Each push to `main` publishes the plugin on GitHub
Pages.

## How it is made

- `featuredraw/` is a git submodule with the canvas and the export. Fix those there, and then
  update the submodule.
- `src/index.ts` registers the plugin, `src/DrawView.tsx` is the tab, and `src/model.ts` turns the
  tree of flamapy into the model of the canvas.
- `src/marks.ts` decides which features an operation marks.
- `src/storage.ts` replaces FeatureDraw's autosave: the model lives in the IDE.
- [How to write plugins for the IDE](https://github.com/flamapy/flamapy-ide/blob/develop/docs/plugin-authoring.md)

## License
[LGPL-3.0](LICENSE.md), like flamapy and FeatureDraw.
