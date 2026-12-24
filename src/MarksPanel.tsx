import { useReactFlow } from "@xyflow/react";
import { useFM } from "./canvas/store";
import type { Mark } from "./marks";

const link = "text-blue-600 hover:underline";

/** What is marked in the drawing and why, over the canvas. */
export default function MarksPanel({ marks, exact, onClear }: { marks: Mark[]; exact: boolean; onClear: () => void }) {
  const flow = useReactFlow();
  const goTo = (features: string[]) => {
    const names = new Set(features);
    const nodes = useFM.getState().nodes.filter((node) => names.has(node.data.name)).map(({ id }) => ({ id }));
    void flow.fitView({ nodes, duration: 300, padding: 0.3, maxZoom: 1.1 });
  };
  return (
    <div
      role="status"
      className="absolute top-3 left-3 z-10 max-w-[320px] px-3 py-2 rounded-md bg-white border border-black/10 shadow-sm text-[12.5px] text-black/80 space-y-1"
    >
      {marks.map(({ text, color, features }) => (
        <div key={text} className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: color }} />
          <span className="flex-1">
            {text}: {features.length || "none"}
          </span>
          {features.length > 0 && (
            <button type="button" className={link} onClick={() => goTo(features)}>
              Go to
            </button>
          )}
        </div>
      ))}
      {!exact && <p className="text-black/50">Not exact: see the output of the operation.</p>}
      <button type="button" className={link} onClick={onClear}>
        Clear
      </button>
    </div>
  );
}
