import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import SearchPalette from "./SearchPalette";
import { useFM } from "./store";
import FeatureNode from "./FeatureNode";
import FeatureEdge from "./FeatureEdge";
import GroupArcs from "./GroupArcs";
import EdgeMarkers from "./EdgeMarkers";
import CanvasLoader from "./CanvasLoader";
import ConstraintEdge from "./ConstraintEdge";
import { parseVisualConstraints } from "./constraintParser";

type TextHistory = { undo(): void; redo(): void };

function Inner({ text }: { text?: TextHistory }) {
  const { nodes, edges: rawEdges, onNodesChange, onEdgesChange, select, selectEdge } = useFM();
  const constraints = useFM((s) => s.constraints);
  const hideConstraints = useFM((s) => s.hideConstraints);
  const selectedEdgeId = useFM((s) => s.selectedEdgeId);

  // Build constraint edges (requires / excludes) from parsed constraints.
  // Each one gets its own lane Y below the tree so they never overlap, and
  // they render behind feature nodes thanks to a negative zIndex.
  const constraintEdges = useMemo(() => {
    if (hideConstraints) return [] as any[];
    let maxBottom = 0;
    for (const n of nodes) {
      const b = n.position.y + 80;
      if (b > maxBottom) maxBottom = b;
    }
    const LANE_GAP = 28;
    const byName = new Map(nodes.map((n) => [n.data.name, n]));
    const visual = parseVisualConstraints(constraints);
    return visual
      .map((v, idx) => {
        const source = v.kind === "requires" ? byName.get(v.from) : byName.get(v.a);
        const target = v.kind === "requires" ? byName.get(v.to) : byName.get(v.b);
        if (!source || !target) return null;
        const raw = constraints.find((c) => c.id === v.id);
        const laneY = raw?.route?.laneY ?? maxBottom + 40 + idx * LANE_GAP;
        return {
          id: `cons_${v.id}`,
          source: source.id,
          target: target.id,
          type: "constraint" as const,
          zIndex: -1,
          selected: selectedEdgeId === `cons_${v.id}`,
          data: {
            kind: v.kind,
            constraintId: v.id,
            laneY,
            routeSourceX: raw?.route?.sourceX,
            routeTargetX: raw?.route?.targetX,
          },
          selectable: true,
        };
      })
      .filter(Boolean) as any[];
  }, [nodes, constraints, selectedEdgeId, hideConstraints]);

  const edges = useMemo(
    () => [
      ...rawEdges,
      ...constraintEdges,
    ],
    [rawEdges, constraintEdges]
  );

  const rf = useReactFlow();
  const [searchOpen, setSearchOpen] = useState(false);

  // First the moves since the last change of the model, and then the changes of the model.
  const undo = () => (useFM.getState().past.length > 0 ? useFM.getState().undo() : text?.undo());
  const redo = () => (useFM.getState().future.length > 0 ? useFM.getState().redo() : text?.redo());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inField = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key === "z" || e.key === "Z")) {
        if (inField) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (mod && (e.key === "y" || e.key === "Y")) {
        if (inField) return;
        e.preventDefault();
        redo();
        return;
      }

      if (mod && (e.key === "0" || e.key === "1")) {
        if (inField) return;
        e.preventDefault();
        rf.fitView({ duration: 300, padding: 0.2 });
        return;
      }

      if (mod && (e.key === "k" || e.key === "K")) {
        if (inField) return;
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rf, text]);

  const nodeTypes = useMemo(() => ({ feature: FeatureNode }), []);
  const edgeTypes = useMemo(() => ({ feature: FeatureEdge, constraint: ConstraintEdge }), []);

  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Manual right-drag pan: we don't hand button 2 to React Flow (that would
  // kill the native contextmenu). Instead we listen here, drag the viewport
  // ourselves, and suppress the contextmenu only when a real drag happened.
  const rdRef = useRef<{ sx: number; sy: number; vx: number; vy: number; z: number; dragging: boolean } | null>(null);
  const suppressCtxRef = useRef(false);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (e.button !== 2) return;
      if (!rootRef.current?.contains(e.target as Node)) return;
      const vp = rf.getViewport();
      rdRef.current = { sx: e.clientX, sy: e.clientY, vx: vp.x, vy: vp.y, z: vp.zoom, dragging: false };
    };
    const onMove = (e: MouseEvent) => {
      const d = rdRef.current;
      if (!d) return;
      const dx = e.clientX - d.sx;
      const dy = e.clientY - d.sy;
      if (!d.dragging && Math.hypot(dx, dy) > 5) d.dragging = true;
      if (d.dragging) rf.setViewport({ x: d.vx + dx, y: d.vy + dy, zoom: d.z });
    };
    const onUp = (e: MouseEvent) => {
      if (e.button !== 2) return;
      const dragged = rdRef.current?.dragging;
      rdRef.current = null;
      if (dragged) suppressCtxRef.current = true; // eat the upcoming contextmenu
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [rf]);

  const onRootContextMenu = (e: React.MouseEvent) => {
    if (suppressCtxRef.current) {
      suppressCtxRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const noMenu = (e: { preventDefault(): void }) => e.preventDefault();

  return (
    <div
      ref={rootRef}
      className="relative h-full w-full"
      onContextMenuCapture={onRootContextMenu}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={(_e, n) => select(n.id)}
        onNodeContextMenu={(e, n) => { noMenu(e); select(n.id); }}
        onSelectionContextMenu={noMenu}
        onEdgeClick={(_e, edge) => selectEdge(edge.id)}
        onEdgeContextMenu={noMenu}
        onPaneContextMenu={noMenu}
        onPaneClick={() => { select(null); selectEdge(null); }}
        onInit={() => {
          // Nodes are measured on the next frame — wait two RAFs so arcs
          // don't flash in "floating" state with fallback sizes.
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setReady(true))
          );
        }}
        nodesConnectable={false}
        edgesReconnectable={false}
        deleteKeyCode={null}
        fitView
        snapToGrid
        snapGrid={[20, 20]}
        multiSelectionKeyCode={["Meta", "Shift", "Control"]}
        selectionOnDrag
        panActivationKeyCode="Space"
        panOnDrag={[1]}
        defaultEdgeOptions={{ type: "feature" }}
        colorMode="light"
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#cfd3da" />
        <Controls showInteractive={false} />
      </ReactFlow>
      <GroupArcs />
      <EdgeMarkers />
      {!ready && <CanvasLoader />}
      {searchOpen && <SearchPalette onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

/** `children` are drawn over the canvas, and can use React Flow's hooks. */
export default function Canvas({ text, children }: {
  /** Undoes the changes of the model, when it can be changed. */
  text?: TextHistory;
  children?: ReactNode;
}) {
  return (
    <ReactFlowProvider>
      <Inner text={text} />
      {children}
    </ReactFlowProvider>
  );
}
