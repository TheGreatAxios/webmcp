export type { ModelContext } from "./global";

export type {
  BridgeClientMessage,
  BridgeServerMessage,
  BridgeToolSummary,
  CallToolResult,
  ContentBlock,
  ExecuteToolOptions,
  GetToolsOptions,
  JourneyDefinition,
  JourneyRegistry,
  JsonSchema,
  ModelContextTesting,
  RegisteredTool,
  RegisterToolOptions,
  ToolAnnotations,
  ToolDescriptor,
  ToolExecuteCallback,
  ToolExecuteCallbackOptions,
  ToolSnapshot,
  WebMCP,
} from "./types";

export { createToolRegistry, type ToolRegistry } from "./registry";
export {
  awaitToolsStable,
  cleanupPolyfill,
  executeToolForBridge,
  experimental_getContinuationManager,
  getJourneyRegistry,
  getRegistry,
  installPolyfill,
  isNativeModelContext,
  listBridgeToolSummaries,
  listBridgeToolSummariesAsync,
  setJourneyRegistry,
} from "./polyfill";

export { WebMCPToolActivatedEvent, WebMCPToolCancelEvent } from "./events";
export { isToolVisibleToCaller } from "./origin-policy";

export { createPageBridgeClient, type PageBridgeClientOptions, type PageBridgeStatus } from "./bridge/page-client";

export { experimental_createJourneyRegistry } from "./experimental/journey";
export {
  experimental_createConfirmQueue,
  experimental_wrapGuardedHandler,
  type ConfirmPrompt,
  type ConfirmQueue,
} from "./experimental/confirm";
export {
  experimental_createSyncStateController,
  type SyncStateController,
} from "./experimental/sync";
export {
  experimental_createContinuationManager,
  type ContinuationHandle,
  type ContinuationManager,
  type ExperimentalModelContextToolInvocation,
} from "./experimental/continuations";
export {
  experimental_buildFormInputSchema,
  experimental_enableDeclarativeForms,
  type DeclarativeFormsController,
  type DeclarativeFormsOptions,
  type DeclarativeSubmitEvent,
} from "./experimental/declarative";

export {
  assertToolName,
  parseToolArgsJson,
  validateToolDescriptor,
} from "./validation";
