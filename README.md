# FeatureDraw plugin for the flamapy IDE

Adds a **Draw** tab to [flamapy-ide](https://github.com/flamapy/flamapy-ide): the model of the
editor on the canvas of [FeatureDraw](https://github.com/diverso-lab/featuredraw), by David Romero.

- flamapy reads the model, so everything it accepts can be drawn: groups, cardinalities, types,
  attributes and constraints.
- Move the boxes and search features. The IDE remembers where you put them.
- Export to SVG, PNG, JPG and PDF, with a legend and the constraints.
- The model itself is changed in the editor of the IDE.

## Build and try it

```bash
git clone --recurse-submodules https://github.com/flamapy/flamapyide-plugin-featuredraw.git
cd flamapyide-plugin-featuredraw
npm install
npm test
npm run build   # writes dist/
npm run serve   # serves it at http://localhost:4180/featuredraw.js
```

In the IDE, open the Plugins view (puzzle icon), allow loading plugins from a URL, and load that
address. To publish the plugin, serve `dist/` from any static site that sends CORS headers.

The plugin needs an IDE whose feature tree says how the features are grouped (`relations`, on its
`develop` branch since December 2026). With an older one, the tab says so.

## How it is made

- `featuredraw/` is a git submodule with the canvas and the export. Fix those there, and then
  update the submodule.
- `src/index.ts` registers the plugin, `src/DrawView.tsx` is the tab, and `src/model.ts` turns the
  tree of flamapy into the model of the canvas.
- `src/storage.ts` replaces FeatureDraw's autosave: the model lives in the IDE.
- [How to write plugins for the IDE](https://github.com/flamapy/flamapy-ide/blob/develop/docs/plugin-authoring.md)

## License
[LGPL-3.0](LICENSE.md), like flamapy and FeatureDraw.
