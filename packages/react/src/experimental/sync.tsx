import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  experimental_createSyncStateController,
  type CallToolResult,
  type JsonSchema,
  type ToolAnnotations,
  type ToolExecuteCallbackOptions,
} from "@thegreataxios/webmcp-core";
import { WebMCPTool } from "../provider";

type WebMCPSyncReducer<T> = (
  state: T,
  args: Record<string, unknown>,
  options?: ToolExecuteCallbackOptions,
) => T | Promise<T>;

export type WebMCPSyncTool<T> =
  | WebMCPSyncReducer<T>
  | {
      reducer: WebMCPSyncReducer<T>;
      description: string;
      title?: string;
      inputSchema?: JsonSchema;
      annotations?: ToolAnnotations;
    };

export interface WebMCPSyncOptions<T> {
  initial: T;
  tools: Record<string, WebMCPSyncTool<T>>;
  onMutation?: (info: {
    tool: string;
    args: Record<string, unknown>;
    previous: T;
    next: T;
  }) => void;
}

export interface WebMCPSyncResult<T> {
  state: T;
  setState: Dispatch<SetStateAction<T>>;
  Tools: ReactNode;
}

/** experimental — agent tool calls update React state automatically */
export function experimental_useWebMCPSync<T>(options: WebMCPSyncOptions<T>): WebMCPSyncResult<T> {
  const [controller] = useState(() => experimental_createSyncStateController<T>(options.initial));
  const [state, setReactState] = useState<T>(() => controller.getState());
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => controller.subscribe(setReactState), [controller]);

  const setState = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      if (typeof action === "function") {
        controller.updateState(action as (value: T) => T);
      } else {
        controller.setState(action);
      }
    },
    [controller],
  );

  const Tools = (
    <>
      {Object.entries(options.tools).map(([name, tool]) => {
        const metadata = typeof tool === "function" ? null : tool;
        const reducer = typeof tool === "function" ? tool : tool.reducer;

        return (
          <WebMCPTool
            key={name}
            name={name}
            title={metadata?.title}
            description={metadata?.description ?? `State-synced: ${name}`}
            inputSchema={metadata?.inputSchema}
            annotations={metadata?.annotations}
            handler={async (args, cbOptions): Promise<CallToolResult> => {
              try {
                let previous!: T;
                const next = await controller.enqueueMutation(
                  (current, a, opts) => {
                    previous = current;
                    return reducer(current, a, opts);
                  },
                  args,
                  cbOptions,
                );
                optionsRef.current.onMutation?.({ tool: name, args, previous, next });
                return {
                  content: [{ type: "text", text: JSON.stringify(next) }],
                  structuredContent: next as Record<string, unknown>,
                };
              } catch (error) {
                return {
                  content: [
                    {
                      type: "text",
                      text: error instanceof Error ? error.message : "State mutation failed",
                    },
                  ],
                  isError: true,
                };
              }
            }}
          />
        );
      })}
    </>
  );

  return { state, setState, Tools };
}
