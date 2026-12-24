import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Canvas from "./canvas/Canvas";
import ExportPreviewModal, { type ExportOpts } from "./canvas/ExportPreviewModal";
import { autoLayout } from "./canvas/layout";
import { useFM, type FMNode } from "./canvas/store";
import type { Analysis, ModelEditor, PluginContext, TreeNode } from "./ide";
import type { LastRun } from "./lastRun";
import { marksOf } from "./marks";
import Editing from "./Editing";
import MarksPanel from "./MarksPanel";
import { constraintLines, modelFromTree, renamed } from "./model";

type Position = { x: number; y: number };
/** The boxes the user moved, by name, in the model with this root. */
type Moved = { root: string; positions: Record<string, Position> };

const EXPORT_DEFAULTS: ExportOpts = {
  transparent: false,
  legend: true,
  legendPosition: "right",
  includeAttributes: true,
  drawConstraintLines: true,
  showConstraintsBlock: true,
  groupLegendAndConstraints: true,
  featureFontPx: 15,
  legendFontPx: 12,
  constraintFontPx: 11.5,
};

const button =
  "px-2.5 py-1.5 rounded-md bg-white border border-black/10 text-[12.5px] text-black/75 shadow-sm hover:bg-blue-50 hover:border-blue-300";

export function makeDrawView(ctx: PluginContext, analysis: Analysis, lastRun: LastRun, editor?: ModelEditor) {
  // The automatic place of each box: the ones that are elsewhere were moved by the user.
  let automatic = new Map<string, Position>();

  const show = (root: TreeNode, constraints: string[]) => {
    const model = modelFromTree(root, constraints);
    const laid = autoLayout(model.nodes, model.edges);
    automatic = new Map(laid.map((node) => [node.data.name, node.position]));
    const { nodes: before, selectedId } = useFM.getState();
    const oldName = renamed(before.map((node) => node.data.name), laid.map((node) => node.data.name));
    const selected = before.find((node) => node.id === selectedId)?.data.name;
    const moved = ctx.settings.get<Moved | null>("moved", null);
    const positions = moved && moved.root === (oldName.get(root.name) ?? root.name) ? moved.positions : {};
    // Boxes without a size are hidden until they are measured: the ones there would blink.
    const measured = new Map(before.map((node) => [node.id, node.measured]));
    const nodes = laid.map((node) => {
      const name = oldName.get(node.data.name) ?? node.data.name;
      return { ...node, measured: measured.get(node.id), position: positions[name] ?? node.position, selected: name === selected };
    });
    const routes = new Map(useFM.getState().constraints.map((c) => [c.expr, c.route]));
    useFM.setState({
      ...model,
      nodes,
      constraints: model.constraints.map((c) => ({ ...c, route: routes.get(c.expr) })),
      selectedId: nodes.find((node) => node.selected)?.id ?? null,
      renamingId: null,
      selectedEdgeId: null,
      // Undo only undoes moves: never back to another model.
      past: [],
      future: [],
    });
  };

  const rememberMoved = (nodes: FMNode[]) => {
    const positions: Moved["positions"] = {};
    for (const { data, position } of nodes) {
      const place = automatic.get(data.name);
      if (place && (place.x !== position.x || place.y !== position.y)) positions[data.name] = position;
    }
    ctx.settings.set<Moved>("moved", { root: nodes[0].data.name, positions });
  };

  const { undo, redo } = ctx.shell.documents;
  const text = editor && undo && redo ? { undo, redo } : undefined;

  return function DrawView() {
    // The names in the drawing; null until there is one.
    const [names, setNames] = useState<ReadonlySet<string> | null>(null);
    const run = useSyncExternalStore(lastRun.subscribe, lastRun.get);
    const [error, setError] = useState<string | null>(null);
    // The text has errors: the drawing is of the model before them.
    const [outdated, setOutdated] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const [exporting, setExporting] = useState(false);
    const [exportOpts, setExportOpts] = useState<ExportOpts>(() => ({
      ...EXPORT_DEFAULTS,
      ...ctx.settings.get<Partial<ExportOpts>>("export", {}),
    }));
    const { nodes, edges, groups, constraints, hideConstraints, toggleHideConstraints, relayout } = useFM();
    const dragging = nodes.some((node) => node.dragging);

    useEffect(() => {
      let latest = 0;
      const load = () => {
        const valid = analysis.validation?.valid !== false;
        setOutdated(!valid);
        if (!valid) return;
        const request = ++latest;
        const constraints = constraintLines(ctx.shell.documents.getText());
        analysis
          .getFeatureTree()
          .then((tree) => {
            if (request !== latest) return;
            show(tree as TreeNode, constraints);
            setError(null);
            setNames(new Set(automatic.keys()));
          })
          .catch((reason) => {
            if (request === latest) setError(reason instanceof Error ? reason.message : String(reason));
          });
      };
      load();
      const subscription = analysis.onValidationChange(load);
      return () => {
        latest = -1;
        subscription.dispose();
      };
    }, []);

    useEffect(() => {
      if (names && !dragging) rememberMoved(nodes);
    }, [names, dragging, nodes]);

    const change = useCallback(async (run: () => Promise<void> | void) => {
      setProblem(null);
      try {
        await run();
        return true;
      } catch (reason) {
        setProblem(reason instanceof Error ? reason.message : String(reason));
        return false;
      }
    }, []);
    useEffect(() => {
      if (!editor) return;
      useFM.setState({ rename: (feature, newName) => void change(() => editor.renameFeature(feature, newName)) });
      return () => useFM.setState({ rename: null, renamingId: null });
    }, [change]);

    const marks = useMemo(() => (run && names ? marksOf(run, names) : null), [run, names]);
    useEffect(() => {
      const highlights = new Map<string, string>();
      for (const { color, features } of marks ?? []) {
        for (const feature of features) highlights.set(feature, color);
      }
      useFM.setState({ highlights });
    }, [marks]);

    const closeExport = useCallback(() => setExporting(false), []);

    if (error || !names) {
      return (
        <div className="featuredraw flex-1 flex items-center justify-center text-sm text-gray-500">
          {error ?? "Drawing the model…"}
        </div>
      );
    }
    return (
      <div className="featuredraw" style={{ position: "relative", width: "100%", height: "100%" }}>
        <div className="absolute inset-0 bg-[#f6f7f9] text-[#111418]">
          <Canvas text={text}>
            {editor && <Editing editor={editor} change={change} />}
            {marks && (
              <MarksPanel marks={marks} exact={run?.result.provenance?.exact !== false} onClear={lastRun.clear} />
            )}
          </Canvas>
          {(problem || outdated) && (
            <div
              role="alert"
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[70%] px-3 py-2 rounded-md bg-white border border-red-300 shadow-md text-[12.5px] text-red-800 flex gap-3"
            >
              {problem ?? "The text of the model has errors. The drawing shows the model before them."}
              {problem && (
                <button type="button" className="text-black/60 hover:underline" onClick={() => setProblem(null)}>
                  Close
                </button>
              )}
            </div>
          )}
          <div className="absolute top-3 right-3 z-10 flex gap-1.5">
            {constraints.length > 0 && (
              <button type="button" className={button} onClick={toggleHideConstraints}>
                {hideConstraints ? "Show constraints" : "Hide constraints"}
              </button>
            )}
            <button type="button" className={button} onClick={relayout} title="Put every box in its automatic place">
              Reset layout
            </button>
            <button type="button" className={button} onClick={() => setExporting(true)}>
              Export…
            </button>
          </div>
        </div>
        <ExportPreviewModal
          open={exporting}
          onClose={closeExport}
          nodes={nodes}
          edges={edges}
          groups={groups}
          constraints={constraints}
          fileBase={nodes[0].data.name.replace(/[^\p{L}\p{N}_-]+/gu, "_")}
          opts={exportOpts}
          onOptsChange={(opts) => {
            setExportOpts(opts);
            ctx.settings.set("export", opts);
          }}
        />
      </div>
    );
  };
}
