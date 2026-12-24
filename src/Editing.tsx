import { useReactFlow, useStore, useStoreApi } from "@xyflow/react";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFM, type FMNode } from "./canvas/store";
import type { ModelEditor } from "./ide";

const GROUPS: Record<string, string> = {
  mandatory: "Always with its parent",
  optional: "Maybe with its parent",
  or: "At least one of the group",
  alternative: "Exactly one of the group",
};

type Open =
  | { kind: "add"; parent: string }
  | { kind: "delete"; feature: string; features: string[]; constraints: string[] };

const tool = "px-2 py-1 text-[12px] text-black/75 hover:bg-blue-50 first:rounded-l-md last:rounded-r-md";
const primary = "px-3 py-1.5 rounded-md text-[12.5px] text-white disabled:opacity-40";
const secondary = "px-3 py-1.5 rounded-md border border-black/10 text-[12.5px] text-black/75 hover:bg-black/5";

/** What the selected feature allows, and the windows that some of it opens. */
export default function Editing({ editor, change }: {
  editor: ModelEditor;
  /** Runs a change of the model, and tells the user when it fails. */
  change: (run: () => Promise<void> | void) => Promise<boolean>;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const selected = useFM((s) => {
    const nodes = s.nodes.filter((node) => node.selected);
    return nodes.length === 1 ? nodes[0] : null;
  });
  const isRoot = useFM((s) => s.nodes[0]?.id === selected?.id);
  const renaming = useFM((s) => s.renamingId !== null);
  const added = useReveal();
  const feature = selected?.data.name;
  const optional = selected?.data.parentRel === "optional";

  const remove = (name: string) =>
    change(() => {
      const { features, constraints } = editor.removalOf(name);
      if (features.length === 1 && constraints.length === 0) return editor.removeFeature(name);
      setOpen({ kind: "delete", feature: name, features, constraints });
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const here = target === document.body || target.closest(".featuredraw");
      if (!selected || open || !here || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key === "F2") useFM.setState({ renamingId: selected.id });
      else if ((event.key === "Delete" || event.key === "Backspace") && !isRoot) void remove(selected.data.name);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      {selected && feature && !renaming && !open && (
        <Beside node={selected}>
          <div role="toolbar" aria-label={`Change ${feature}`} className="flex w-max divide-x divide-black/10 rounded-md bg-white border border-black/15 shadow-md">
            <button type="button" className={tool} title="F2, or a double click on the feature" onClick={() => useFM.setState({ renamingId: selected.id })}>
              Rename
            </button>
            <button type="button" className={tool} onClick={() => setOpen({ kind: "add", parent: feature })}>
              Add below…
            </button>
            {!isRoot && !selected.data.inGroup && (
              <button type="button" className={tool} onClick={() => change(() => editor.setOptional(feature, !optional))}>
                {optional ? "Make mandatory" : "Make optional"}
              </button>
            )}
            {!isRoot && (
              <button type="button" className={`${tool} text-red-700`} title="Delete" onClick={() => remove(feature)}>
                Delete
              </button>
            )}
          </div>
        </Beside>
      )}
      {open?.kind === "add" && (
        <AddWindow
          parent={open.parent}
          editor={editor}
          onClose={() => setOpen(null)}
          onAdd={async (name, group) => {
            setOpen(null);
            if (await change(() => editor.addFeature(open.parent, name, group))) added(name);
          }}
        />
      )}
      {open?.kind === "delete" && (
        <Window title={`Delete '${open.feature}'?`} onClose={() => setOpen(null)}>
          {open.features.length > 1 && (
            <p>
              Also the {open.features.length - 1} below it: {shortList(open.features.slice(1))}.
            </p>
          )}
          {open.constraints.length > 0 && (
            <>
              <p>These constraints name {open.features.length > 1 ? "them" : "it"}, and go too:</p>
              <ul className="max-h-40 overflow-y-auto font-mono text-[12px] space-y-0.5">
                {open.constraints.map((constraint, i) => <li key={i}>{constraint}</li>)}
              </ul>
            </>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={secondary} onClick={() => setOpen(null)}>Cancel</button>
            <button
              type="button"
              autoFocus
              className={`${primary} bg-red-600`}
              onClick={() => {
                setOpen(null);
                void change(() => editor.removeFeature(open.feature));
              }}
            >
              Delete
            </button>
          </div>
        </Window>
      )}
    </>
  );
}

/** Over a box, or under it when there is no room, and always inside of the canvas. */
function Beside({ node, children }: { node: FMNode; children: ReactNode }) {
  const [x, y, zoom] = useStore((s) => s.transform);
  const canvasWidth = useStore((s) => s.width);
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => setWidth(ref.current!.offsetWidth));
  const { width: boxWidth = 150, height: boxHeight = 48 } = node.measured ?? {};
  const top = node.position.y * zoom + y - 46;
  const left = (node.position.x + boxWidth / 2) * zoom + x - width / 2;
  return (
    <div
      ref={ref}
      className="absolute z-10"
      style={{
        left: Math.max(8, Math.min(left, canvasWidth - width - 8)),
        top: top < 8 ? (node.position.y + boxHeight) * zoom + y + 12 : top,
      }}
    >
      {children}
    </div>
  );
}

const shortList = (names: string[]) =>
  names.length > 8 ? `${names.slice(0, 8).join(", ")}…` : names.join(", ");

function AddWindow({ parent, editor, onAdd, onClose }: {
  parent: string;
  editor: ModelEditor;
  onAdd: (name: string, group: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  // The kinds of group that it has, with that of its last child ready to go on with it.
  const [groups] = useState(() => {
    const { nodes, edges, groups } = useFM.getState();
    const id = nodes.find((node) => node.data.name === parent)?.id;
    const last = edges.filter((edge) => edge.source === id).at(-1)?.target;
    const some = groups.filter((g) => g.parentId === id && g.type === "cardinality").map((g) => g.childrenIds[0]);
    try {
      return [...some, last]
        .flatMap((child) => nodes.find((node) => node.id === child)?.data.name ?? [])
        .flatMap((child) => editor.groupOf(child) ?? []);
    } catch {
      return []; // the text has changed: adding will say it
    }
  });
  const [group, setGroup] = useState(groups.at(-1) ?? "optional");
  const problem = name ? editor.nameProblem(name) : undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name && !problem) onAdd(name, group);
  };
  return (
    <Window title={`New feature below '${parent}'`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <input
          autoFocus
          aria-label="Name of the feature"
          placeholder="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="w-full px-2 py-1.5 rounded-md border border-black/20 bg-white text-[13px] outline-none focus:border-blue-500"
        />
        {problem && <p role="alert" className="text-red-700">{problem}</p>}
        <div className="space-y-1">
          {[...new Set([...Object.keys(GROUPS), ...groups])].map((kind) => (
            <label key={kind} className="flex items-center gap-2">
              <input type="radio" name="featuredraw-group" checked={group === kind} onChange={() => setGroup(kind)} />
              <span>{kind}</span>
              <span className="text-black/50">{GROUPS[kind] ?? "In that group"}</span>
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={!name || !!problem} className={`${primary} bg-blue-600`}>Add</button>
        </div>
      </form>
    </Window>
  );
}

function Window({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/20" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="w-[380px] max-w-[92%] p-4 rounded-xl bg-white border border-black/10 shadow-xl text-[13px] text-black/80 space-y-3"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === "Escape" && onClose()}
      >
        <h2 className="text-[14px] font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Selects a feature when it gets to the drawing, and brings it into view. */
function useReveal() {
  const flow = useReactFlow();
  const store = useStoreApi();
  const waiting = useRef<string | null>(null);
  const nodes = useFM((s) => s.nodes);
  const reveal = () => {
    const node = useFM.getState().nodes.find(({ data }) => data.name === waiting.current);
    if (!node) return;
    waiting.current = null;
    useFM.getState().select(node.id);
    const { width, height, transform: [x, y, zoom] } = store.getState();
    const left = node.position.x * zoom + x;
    const top = node.position.y * zoom + y;
    if (left < 0 || top < 0 || left + 150 * zoom > width || top + 48 * zoom > height) {
      void flow.setCenter(node.position.x + 75, node.position.y + 24, { zoom, duration: 300 });
    }
  };
  useEffect(reveal, [nodes]);
  return (name: string) => {
    waiting.current = name;
    reveal();
  };
}
