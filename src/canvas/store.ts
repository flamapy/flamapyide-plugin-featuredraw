import { applyEdgeChanges, applyNodeChanges, type Edge, type EdgeChange, type Node, type NodeChange } from "@xyflow/react";
import { create } from "zustand";
import { autoLayout } from "./layout";
import type { Constraint, ConstraintRoute, FeatureNodeData, Group } from "./types";

export type FMNode = Node<FeatureNodeData, "feature">;
export type FMEdge = Edge<{ parentRel?: "mandatory" | "optional"; inGroup?: boolean }>;

type Position = { x: number; y: number };
/** Where the boxes are, by id. */
type Places = Map<string, Position>;

/** The drawing: what it shows, and where. The model itself is the text of the IDE. */
type State = {
  nodes: FMNode[];
  edges: FMEdge[];
  groups: Group[];
  constraints: Constraint[];
  selectedId: string | null;
  selectedEdgeId: string | null;
  hideConstraints: boolean;
  /** Colour of the features to point out, by name (e.g. the result of an analysis). */
  highlights: ReadonlyMap<string, string>;
  /** Gives a feature another name. Null when the model cannot be changed. */
  rename: ((feature: string, newName: string) => void) | null;
  /** The box where the user is writing a name. */
  renamingId: string | null;
  /** The moves of the boxes, for undo and redo. */
  past: Places[];
  future: Places[];

  onNodesChange: (changes: NodeChange<FMNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<FMEdge>[]) => void;
  select: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  setConstraintRoute: (id: string, route: ConstraintRoute) => void;
  toggleHideConstraints: () => void;
  relayout: () => void;
  undo: () => void;
  redo: () => void;
};

const HISTORY_LIMIT = 100;

const initial = {
  nodes: [],
  edges: [],
  groups: [],
  constraints: [],
  selectedId: null,
  selectedEdgeId: null,
  hideConstraints: false,
  highlights: new Map<string, string>(),
  rename: null,
  renamingId: null,
  past: [],
  future: [],
};

export const useFM = create<State>()((set, get) => {
  const places = (): Places => new Map(get().nodes.map((n) => [n.id, n.position]));
  const remember = () => set({ past: [...get().past, places()].slice(-HISTORY_LIMIT), future: [] });
  const moveTo = (to: Places) => get().nodes.map((n) => ({ ...n, position: to.get(n.id) ?? n.position }));

  return {
    ...initial,

    onNodesChange: (changes) => {
      // Once for each move: at its start, while the boxes are where undo has to bring them back.
      const starts =
        changes.some((c) => c.type === "position" && c.dragging) && !get().nodes.some((n) => n.dragging);
      if (starts) remember();
      set({ nodes: applyNodeChanges(changes, get().nodes) });
    },
    onEdgesChange: (changes) => set({ edges: applyEdgeChanges(changes, get().edges) }),

    // React Flow draws the selection with its own `selected`.
    select: (id) =>
      set({
        selectedId: id,
        selectedEdgeId: null,
        nodes: get().nodes.map((n) => (!!n.selected === (n.id === id) ? n : { ...n, selected: n.id === id })),
      }),
    selectEdge: (id) =>
      set({
        selectedEdgeId: id,
        selectedId: null,
        edges: get().edges.map((e) => (!!e.selected === (e.id === id) ? e : { ...e, selected: e.id === id })),
      }),
    setConstraintRoute: (id, route) =>
      set({ constraints: get().constraints.map((c) => (c.id === id ? { ...c, route: { ...c.route, ...route } } : c)) }),
    toggleHideConstraints: () => set({ hideConstraints: !get().hideConstraints }),

    relayout: () => {
      remember();
      set({ nodes: autoLayout(get().nodes, get().edges) });
    },
    undo: () => {
      const { past, future } = get();
      const previous = past.at(-1);
      if (previous) set({ nodes: moveTo(previous), past: past.slice(0, -1), future: [...future, places()] });
    },
    redo: () => {
      const { past, future } = get();
      const next = future.at(-1);
      if (next) set({ nodes: moveTo(next), past: [...past, places()], future: future.slice(0, -1) });
    },
  };
});

/** Modules stay loaded when the plugin is turned off. */
export const resetCanvas = () => useFM.setState(initial);
