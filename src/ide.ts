// The part of the flamapy IDE's plugin API that this plugin uses. The package with the
// types (@flamapy/ide-plugin-api) is not on npm; the contract is in
// https://github.com/flamapy/flamapy-ide/blob/develop/docs/plugin-authoring.md
import type { ComponentType } from "react";

export interface Disposable {
  dispose(): void;
}

/** A feature as the engine of the IDE sends it. */
export interface TreeNode {
  name: string;
  attributes: {
    isAbstract: boolean;
    featureType: string;
    isMultifeature: boolean;
    featureCardinality: { min: number; max: number };
    attributes: { name: string; value: string }[];
    /** How `children` are grouped, in the same order: `size` in each one. */
    relations?: { min: number; max: number; size: number }[];
  };
  children?: TreeNode[];
}

/** The service `flamapy.engine.analysis`. */
export interface Analysis {
  readonly validation: { valid: boolean } | null;
  onValidationChange(listener: () => void): Disposable;
  ensureValidated(): Promise<{ valid: boolean } | null>;
  getFeatureTree(): Promise<unknown>;
}

/** The service `flamapy.engine.modelEditor`, since API 1.3: it changes the text of the model. */
export interface ModelEditor {
  nameProblem(name: string, current?: string): string | undefined;
  groupOf(feature: string): string | undefined;
  addFeature(parent: string, name: string, group: string): Promise<void>;
  renameFeature(feature: string, newName: string): Promise<void>;
  setOptional(feature: string, optional: boolean): Promise<void>;
  removalOf(feature: string): { features: string[]; constraints: string[] };
  removeFeature(feature: string): Promise<void>;
}

/** The result of an operation, as the IDE shows it. */
export interface OperationRun {
  /** For flamapy's own operations, their method: `dead_features`... */
  id: string;
  label: string;
  args: Record<string, unknown>;
  result: (
    | { kind: "text"; value: string }
    | { kind: "json"; value: unknown }
    | { kind: "table"; columns: string[]; rows: unknown[][] }
    | { kind: "configuration"; selected: string[] }
    | { kind: "configurations" }
  ) & { provenance?: { exact: boolean } };
}

export interface PluginContext {
  shell: {
    documents: {
      getText(): string;
      onDidChange(listener: () => void): Disposable;
      /** Since API 1.3. */
      undo?(): void;
      redo?(): void;
    };
    operations: { onDidRun(listener: (run: OperationRun) => void): Disposable };
    views: {
      register(view: {
        id: string;
        title: string;
        order?: number;
        component: ComponentType;
        onBeforeOpen?(): Promise<{ ok: boolean; message?: string }>;
      }): Disposable;
    };
    files: { save(name: string, data: Blob): void | Promise<void> };
  };
  services: { get<T>(id: string): T; tryGet<T>(id: string): T | undefined };
  settings: {
    get<T>(key: string, fallback: T): T;
    set<T>(key: string, value: T): void;
  };
  subscriptions: Disposable[];
}
