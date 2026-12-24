import type { Disposable, OperationRun, PluginContext } from "./ide";

export interface LastRun extends Disposable {
  get(): OperationRun | null;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/**
 * The last operation, kept while the model does not change: also the ones that ran before the
 * tab was opened.
 */
export function createLastRun(ctx: PluginContext): LastRun {
  let last: OperationRun | null = null;
  const listeners = new Set<() => void>();
  const set = (run: OperationRun | null) => {
    if (run === last) return;
    last = run;
    for (const listener of [...listeners]) listener();
  };
  const subscriptions = [
    ctx.shell.operations.onDidRun(set),
    ctx.shell.documents.onDidChange(() => set(null)),
  ];
  return {
    get: () => last,
    clear: () => set(null),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    dispose: () => subscriptions.forEach((subscription) => subscription.dispose()),
  };
}
