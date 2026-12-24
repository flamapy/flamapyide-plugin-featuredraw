import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useState } from "react";
import { useFM } from "./store";
import { tint } from "./tint";
import type { FeatureNodeData } from "./types";

export default function FeatureNode({ data, selected, id }: NodeProps) {
  const d = data as FeatureNodeData;
  const highlight = useFM((s) => s.highlights.get(d.name));
  const hasChildren = useFM((s) => s.edges.some((e) => e.source === id));
  const renaming = useFM((s) => s.renamingId === id);
  const canRename = useFM((s) => s.rename !== null);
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
      {renaming ? (
        <NameInput name={d.name} />
      ) : (
        <span
          className="text-[15px] font-semibold text-black/90"
          onDoubleClick={(e) => {
            if (!canRename) return;
            e.stopPropagation();
            useFM.setState({ renamingId: id });
          }}
        >
          {d.name}
        </span>
      )}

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

function NameInput({ name }: { name: string }) {
  const [draft, setDraft] = useState(name);
  const close = (save: boolean) => {
    // Taking the input away also makes it lose the focus.
    if (useFM.getState().renamingId === null) return;
    useFM.setState({ renamingId: null });
    const newName = draft.trim();
    if (save && newName && newName !== name) useFM.getState().rename?.(name, newName);
  };
  return (
    <input
      autoFocus
      aria-label={`New name of ${name}`}
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => close(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") close(true);
        else if (e.key === "Escape") close(false);
      }}
      className="nodrag text-[15px] font-semibold text-center bg-white text-black outline-none border border-blue-400 rounded px-1 w-full"
    />
  );
}
