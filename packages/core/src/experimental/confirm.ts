/**
 * Framework-agnostic HITL (Human-in-the-Loop) FIFO confirmation queue.
 * Shared across React, Svelte, and Vue adapters so all frameworks have identical semantics.
 */

export interface ConfirmPrompt {
  readonly tool: string;
  readonly args: Record<string, unknown>;
  readonly approve: () => void;
  readonly reject: (reason?: string) => void;
}

export interface ConfirmQueue {
  getPending(): ConfirmPrompt | null;
  request(tool: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<boolean>;
  subscribe(listener: (pending: ConfirmPrompt | null) => void): () => void;
  dispose(): void;
}

interface QueueEntry {
  readonly tool: string;
  readonly args: Record<string, unknown>;
  readonly resolve: (approved: boolean) => void;
  readonly cleanupAbort?: () => void;
}

export function experimental_createConfirmQueue(): ConfirmQueue {
  const queue: QueueEntry[] = [];
  const listeners = new Set<(pending: ConfirmPrompt | null) => void>();
  let activePrompt: ConfirmPrompt | null = null;
  let disposed = false;

  const notify = () => {
    for (const listener of listeners) {
      listener(activePrompt);
    }
  };

  const advance = () => {
    if (activePrompt !== null) return;
    if (disposed || queue.length === 0) {
      activePrompt = null;
      notify();
      return;
    }
    const head = queue[0];
    const settle = (approved: boolean) => {
      if (queue[0] !== head) return;
      queue.shift();
      head.cleanupAbort?.();
      head.resolve(approved);
      activePrompt = null;
      notify();
      if (!disposed && queue.length > 0) {
        queueMicrotask(advance);
      }
    };
    activePrompt = {
      tool: head.tool,
      args: head.args,
      approve: () => settle(true),
      reject: () => settle(false),
    };
    notify();
  };

  return {
    getPending() {
      return activePrompt;
    },

    request(tool, args, signal) {
      return new Promise<boolean>((resolve) => {
        if (disposed || signal?.aborted) {
          resolve(false);
          return;
        }
        let cleanupAbort: (() => void) | undefined;
        const entry: QueueEntry = {
          tool,
          args,
          resolve,
          get cleanupAbort() {
            return cleanupAbort;
          },
        };
        if (signal) {
          const onAbort = () => {
            const idx = queue.indexOf(entry);
            if (idx === -1) return;
            queue.splice(idx, 1);
            resolve(false);
            if (idx === 0) {
              activePrompt = null;
              notify();
              queueMicrotask(advance);
            }
          };
          signal.addEventListener("abort", onAbort, { once: true });
          cleanupAbort = () => signal.removeEventListener("abort", onAbort);
        }
        queue.push(entry);
        if (queue.length === 1) {
          advance();
        }
      });
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of queue.splice(0)) {
        entry.cleanupAbort?.();
        entry.resolve(false);
      }
      activePrompt = null;
      notify();
      listeners.clear();
    },
  };
}

/**
 * Wrap a tool handler with fail-closed HITL confirmation semantics.
 * Shared across React, Svelte, and Vue adapters so all frameworks enforce identical guarantees.
 */
export function experimental_wrapGuardedHandler(options: {
  name: string;
  requiresConfirm?: boolean;
  queue: ConfirmQueue | undefined;
  handler: (
    args: Record<string, unknown>,
    cbOptions?: import("../types").ToolExecuteCallbackOptions,
  ) => unknown | Promise<unknown>;
}): (
  args: Record<string, unknown>,
  cbOptions?: import("../types").ToolExecuteCallbackOptions,
) => Promise<unknown> {
  const requiresConfirm = options.requiresConfirm ?? true;
  return async (args, cbOptions) => {
    if (requiresConfirm && !options.queue) {
      return {
        content: [{ type: "text", text: "Confirmation provider unavailable" }],
        isError: true,
      };
    }
    if (requiresConfirm && options.queue) {
      const approved = await options.queue.request(options.name, args, cbOptions?.signal);
      if (cbOptions?.signal?.aborted) {
        throw cbOptions.signal.reason ?? new DOMException("Aborted", "AbortError");
      }
      if (!approved) {
        return {
          content: [{ type: "text", text: "User declined" }],
          isError: true,
        };
      }
    }
    return await options.handler(args, cbOptions);
  };
}
