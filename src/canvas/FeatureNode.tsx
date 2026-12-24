import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useFM } from "./store";
import { tint } from "./tint";
import type { FeatureNodeData } from "./types";

export default function FeatureNode({ data, selected, id }: NodeProps) {
  const d = data as FeatureNodeData;
  const highlight = useFM((s) => s.highlights.get(d.name));
  const hasChildren = useFM((s) => s.edges.some((e) => e.source === id));
  const isAbstract = d.abstract ?? hasChildren;

  return (
    <div
      className="rounded-xl border-2 px-3 py-2.5 min-w-[150px] text-center"
      style={{
        background: highlight ? tint(highlight) : isAbstract ? "#e5e7eb" : "#ffffff",
        borderColor: selected ? "#2b6cff" : highlight ?? "#111418",
        boxShadow: selected ? "0 0 0 2px #2b6cff33" : "0 1px 2px rgba(0,0,0,.06)",
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: "transparent", border: "none", width: 1, height: 1, top: 0 }}
      />
      <span className="text-[15px] font-semibold text-black/90">{d.name}</span>

      {(d.cardinality || d.attributes.length > 0) && (
        <div className="mt-1.5 pt-1.5 border-t border-black/10 text-left space-y-0.5">
          {d.cardinality && (
            <div className="text-[12px] font-mono text-black/60 px-0.5">
              cardinality [{d.cardinality.lower}..{d.cardinality.upper}]
            </div>
          )}
          {d.attributes.map((a, i) => (
            <div key={i} className="text-[12px] font-mono px-0.5 flex gap-1.5 truncate">
              <span className="text-black/40 truncate">{a.key}</span>
              <span className="text-black/80 truncate">{a.value}</span>
            </div>
          ))}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: "transparent", border: "none", width: 1, height: 1, bottom: 0 }}
      />
    </div>
  );
}
