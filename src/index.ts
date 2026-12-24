import { setSaveFile } from "./canvas/exporter";
import { version } from "../package.json";
import { makeDrawView } from "./DrawView";
import type { Analysis, ModelEditor, PluginContext } from "./ide";
import { createLastRun } from "./lastRun";
import { resetCanvas } from "./canvas/store";
import css from "./plugin.css?inline";

/** FeatureDraw as a remote plugin of the flamapy IDE: the canvas, with flamapy's model. */
export default {
  manifest: {
    id: "diversolab.featuredraw",
    name: "FeatureDraw",
    version,
    engines: { pluginApi: "^1.2.0" },
    dependencies: ["flamapy.engine"],
    description:
      "Draws the feature model in the usual notation, and marks what the operations find in it. Change the model from the drawing, move the boxes, and export it all for a paper.",
    authors: [{ name: "David Romero", affiliation: "Diverso Lab, Universidad de Sevilla" }],
    repository: "https://github.com/flamapy/flamapyide-plugin-featuredraw",
    homepage: "https://github.com/diverso-lab/featuredraw",
    license: "LGPL-3.0-only",
  },
  activate(ctx: PluginContext) {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
    setSaveFile(ctx.shell.files.save);
    resetCanvas();

    const analysis = ctx.services.get<Analysis>("flamapy.engine.analysis");
    const lastRun = createLastRun(ctx);
    ctx.subscriptions.push(
      lastRun,
      { dispose: () => style.remove() },
      { dispose: () => setSaveFile() },
      ctx.shell.views.register({
        id: "diversolab.featuredraw.view",
        title: "Draw",
        order: 15,
        component: makeDrawView(ctx, analysis, lastRun, ctx.services.tryGet<ModelEditor>("flamapy.engine.modelEditor")),
        async onBeforeOpen() {
          const validation = await analysis.ensureValidated();
          return validation?.valid
            ? { ok: true }
            : { ok: false, message: "The model is not valid. Fix its errors before drawing it." };
        },
      }),
    );
  },
};
