import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  experimental_createConfirmQueue,
  experimental_wrapGuardedHandler,
  type CallToolResult,
  type ConfirmPrompt,
  type ConfirmQueue,
  type JsonSchema,
  type ToolAnnotations,
  type ToolExecuteCallbackOptions,
} from "@thegreataxios/webmcp-core";
import { WebMCPTool } from "../provider";

export type PendingConfirmation = ConfirmPrompt;

interface ConfirmContextValue {
  readonly pending: PendingConfirmation | null;
  readonly queue: ConfirmQueue;
  readonly request: (
    tool: string,
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function experimental_WebMCPConfirmProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ConfirmQueue>(() => experimental_createConfirmQueue());
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const disposedRef = useRef(false);

  useEffect(() => {
    if (disposedRef.current) {
      disposedRef.current = false;
      setQueue(experimental_createConfirmQueue());
      return;
    }
    const unsubscribe = queue.subscribe(setPending);
    return () => {
      unsubscribe();
      queue.dispose();
      disposedRef.current = true;
    };
  }, [queue]);

  const contextValue = useMemo<ConfirmContextValue>(
    () => ({
      pending,
      queue,
      request: (tool, args, signal) => queue.request(tool, args, signal),
    }),
    [pending, queue],
  );

  return <ConfirmContext.Provider value={contextValue}>{children}</ConfirmContext.Provider>;
}

export function experimental_useWebMCPConfirm() {
  const ctx = useContext(ConfirmContext);
  return {
    pending: ctx?.pending ?? null,
    requestConfirmation: ctx?.request,
  };
}

export interface GuardedToolProps {
  name: string;
  title?: string;
  description: string;
  inputSchema?: JsonSchema;
  outputSchema?: JsonSchema;
  annotations?: ToolAnnotations;
  exposedTo?: string[];
  requiresConfirm?: boolean;
  handler: (
    args: Record<string, unknown>,
    options?: ToolExecuteCallbackOptions,
  ) => CallToolResult | unknown | Promise<CallToolResult | unknown>;
}

/** experimental — wraps WebMCPTool with optional confirmation gate */
export function experimental_WebMCPGuardedTool({
  name,
  title,
  description,
  inputSchema,
  outputSchema,
  annotations,
  exposedTo,
  requiresConfirm = true,
  handler,
}: GuardedToolProps) {
  const ctx = useContext(ConfirmContext);
  const guardedHandler = experimental_wrapGuardedHandler({
    name,
    requiresConfirm,
    queue: ctx?.queue,
    handler,
  });

  return (
    <WebMCPTool
      name={name}
      title={title}
      description={description}
      inputSchema={inputSchema}
      outputSchema={outputSchema}
      annotations={annotations}
      exposedTo={exposedTo}
      handler={guardedHandler}
    />
  );
}
