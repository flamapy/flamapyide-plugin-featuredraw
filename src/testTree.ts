import type { TreeNode } from "./ide";

/** A feature as flamapy gives it, for the tests. */
export const feature = (name: string, extra: Partial<TreeNode["attributes"]> = {}, children?: TreeNode[]): TreeNode => ({
  name,
  attributes: {
    isAbstract: false,
    featureType: "Boolean",
    isMultifeature: false,
    featureCardinality: { min: 1, max: 1 },
    attributes: [],
    relations: [],
    ...extra,
  },
  children,
});
