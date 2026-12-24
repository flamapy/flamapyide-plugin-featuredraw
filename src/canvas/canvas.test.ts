import { beforeEach, expect, it } from "vitest";
import { modelFromTree } from "../model";
import { feature } from "../testTree";
import { buildSVG } from "./exporter";
import { autoLayout } from "./layout";
import { resetCanvas, useFM } from "./store";
import { tint } from "./tint";

const relations = [{ min: 0, max: 1, size: 1 }];
/** A, with B below it, with C below it. */
const model = (names: string[] = []) => {
  const attributes = names.map((name) => ({ name, value: "1" }));
  return modelFromTree(feature("A", { relations }, [feature("B", { relations, attributes }, [feature("C")])]), []);
};
beforeEach(resetCanvas);

it("undoes and redoes a whole move", () => {
  useFM.setState(model());
  const { nodes, onNodesChange, undo, redo } = useFM.getState();
  const { id, position } = nodes[0];
  const place = () => useFM.getState().nodes[0].position;
  for (const [x, dragging] of [[10, true], [20, true], [30, true], [30, false]] as const) {
    onNodesChange([{ id, type: "position", position: { x, y: 0 }, dragging }]);
  }
  expect(place()).toEqual({ x: 30, y: 0 });
  undo();
  expect(place()).toEqual(position);
  redo();
  expect(place()).toEqual({ x: 30, y: 0 });
});

it("moves the levels down only when the boxes above need it", () => {
  const heights = (attributes: string[]) => {
    const { nodes, edges } = model(attributes);
    return autoLayout(nodes, edges).map((n) => n.position.y);
  };
  expect(heights([])).toEqual([40, 150, 260]);
  const [a, b, c] = heights(["a", "b", "c", "d", "e", "f"]);
  expect([a, b]).toEqual([40, 150]);
  expect(c).toBeGreaterThan(b + 44 + 6 * 18);
});

it("exports the highlighted features in their colour", () => {
  const { nodes, edges, groups } = model();
  const svg = (highlights?: Map<string, string>) => buildSVG(nodes, edges, groups, { highlights });
  expect(tint("#dc2626")).toBe("#f9dcdc");
  expect(svg()).not.toContain("#dc2626");
  expect(svg(new Map([["B", "#dc2626"]])).match(/fill="#f9dcdc" stroke="#dc2626"/g)).toHaveLength(1);
});
