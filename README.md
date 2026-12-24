# FeatureDraw plugin for the flamapy IDE and VS Code

[How to use it](https://www.flamapy.org/flamapyide-plugin-featuredraw/)

Adds a **Draw** tab to the web IDE of flamapy ([flamapy-ide](https://github.com/flamapy/flamapy-ide))
and to its [extension for VS Code](https://github.com/flamapy/vscode_extension): the model of the editor
on the canvas of [FeatureDraw](https://github.com/diverso-lab/featuredraw), by David Romero.

- flamapy reads the model, so everything it accepts can be drawn: groups, cardinalities, types,
  attributes and constraints.
- Run an operation of the IDE and see its result in the drawing: dead features in red, false
  optional ones in orange, and other lists of features (core, leaf, a configuration...) in
  green. **Go to** shows them in a large model. The marks go when the model changes.
- Change the model from the drawing: rename, add and delete features, and make them mandatory or
  optional. Only the lines of the text that it affects change, and undo works in both places.
- Move the boxes and search features. The IDE remembers where you put them.
- Export to SVG, PNG, JPG and PDF, with a legend and the constraints.

## Use it

The same file works in the web IDE and in VS Code. In both, it is installed from its address:

```
https://www.flamapy.org/flamapyide-plugin-featuredraw/featuredraw.js
```

- **Web IDE**: open the Plugins view (puzzle icon), allow loading plugins from a URL, and load it.
  It needs version 1.2 of the IDE's plugin API, which the
  [preview of the IDE](https://ide-preview.flamapy.org/) has. Changing the model needs version 1.3:
  without it, the plugin only draws. An older IDE says so in the Plugins view.
- **VS Code**: with [Flamapy IDE for VS Code](https://marketplace.visualstudio.com/items?itemName=diversolab.flamapy)
  1.1 or later, open a model, run **Flamapy: Manage Plugins…** and choose *Install a Plugin from its
  Address…*. There, renaming a feature also changes the configurations and the templates.

## Build it

```bash
git clone https://github.com/flamapy/flamapyide-plugin-featuredraw.git
cd flamapyide-plugin-featuredraw
npm install
npm test
npm run build   # writes dist/
npm run serve   # serves it at http://localhost:4180/featuredraw.js
```

Load that address in the IDE or in VS Code in the same way. Each push to `main` publishes the plugin on GitHub
Pages.

## How it is made

- `src/canvas/` draws and exports: the canvas of FeatureDraw, by David Romero, which came from
  [its repository](https://github.com/diverso-lab/featuredraw) at commit `934b194` and is now
  maintained here.
- `src/index.ts` registers the plugin, `src/DrawView.tsx` is the tab, and `src/model.ts` turns the
  tree of flamapy into the model of the canvas.
- `src/Editing.tsx` is what the user can change. The service `flamapy.engine.modelEditor` of the IDE
  makes the changes in the text.
- `src/marks.ts` decides which features an operation marks.
- `site/` is the page at the address of the plugin.
- [How to write plugins for the IDE](https://github.com/flamapy/flamapy-ide/blob/develop/docs/plugin-authoring.md)

## License
[LGPL-3.0](LICENSE.md), like flamapy and FeatureDraw.
