/**
 * Framework-agnostic serialized state-sync controller for WebMCP tools.
 * Serializes overlapping async tool mutations in FIFO order and notifies subscribers.
 */

import type { ToolExecuteCallbackOptions } from "../types";

export interface SyncStateController<TState> {
  getState(): TState;
  setState(next: TState): void;
  updateState(fn: (prev: TState) => TState): void;
  subscribe(listener: (next: TState) => void): () => void;
  enqueueMutation(
    reducer: (
      state: TState,
      args: Record<string, unknown>,
      options?: ToolExecuteCallbackOptions,
    ) => TState | Promise<TState>,
    args: Record<string, unknown>,
    options?: ToolExecuteCallbackOptions,
  ): Promise<TState>;
}

export function experimental_createSyncStateController<TState>(
  initial: TState,
): SyncStateController<TState> {
  let current = initial;
  let queue: Promise<void> = Promise.resolve();
  const listeners = new Set<(next: TState) => void>();

  const setState = (next: TState) => {
    current = next;
    for (const listener of listeners) {
      listener(next);
    }
  };

  return {
    getState: () => current,
    setState,
    updateState: (fn) => setState(fn(current)),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    enqueueMutation(reducer, args, options) {
      const run = queue.then(async () => {
        const next = await reducer(current, args, options);
        setState(next);
        return next;
      });
      queue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}
