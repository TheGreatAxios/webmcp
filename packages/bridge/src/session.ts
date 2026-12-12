import type { ServerWebSocket } from "bun";
import type { BridgeClientMessage, BridgeServerMessage, BridgeToolSummary } from "./protocol";

type WsData = { authenticated: boolean };

export class PageSession {
  #ws: ServerWebSocket<WsData> | null = null;
  #tools: BridgeToolSummary[] = [];
  #pending = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();
  #onToolsChanged?: () => void;

  constructor(onToolsChanged?: () => void) {
    this.#onToolsChanged = onToolsChanged;
  }

  setSocket(ws: ServerWebSocket<WsData>) {
    if (this.#ws && this.#ws !== ws) {
      this.#setTools([]);
      for (const [, pending] of this.#pending) {
        pending.reject(new Error("Page replaced by new connection"));
      }
      this.#pending.clear();
    }
    this.#ws = ws;
  }

  clearSocket(ws?: ServerWebSocket<WsData>) {
    if (ws && this.#ws !== ws) return;
    this.#ws = null;
    this.#setTools([]);
    for (const [, pending] of this.#pending) {
      pending.reject(new Error("Page disconnected"));
    }
    this.#pending.clear();
  }

  isConnected(): boolean {
    return this.#ws != null && this.#ws.readyState === WebSocket.OPEN;
  }

  getTools(): BridgeToolSummary[] {
    return this.#tools;
  }

  handleMessage(raw: string, token: string, sender?: ServerWebSocket<WsData>): void {
    const ws = this.#ws;
    if (!ws) return;
    if (sender && sender !== ws) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" } satisfies BridgeServerMessage));
      return;
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as { type?: unknown }).type !== "string"
    ) {
      ws.send(JSON.stringify({ type: "error", message: "Invalid message" } satisfies BridgeServerMessage));
      return;
    }

    const msg = parsed as BridgeClientMessage;

    if (msg.type === "auth") {
      if (msg.token !== token) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid token" } satisfies BridgeServerMessage));
        ws.close(4401, "Unauthorized");
        return;
      }
      ws.data.authenticated = true;
      ws.send(JSON.stringify({ type: "auth_ok" } satisfies BridgeServerMessage));
      return;
    }

    if (!ws.data.authenticated) {
      ws.send(JSON.stringify({ type: "error", message: "Unauthorized" } satisfies BridgeServerMessage));
      ws.close(4401, "Unauthorized");
      return;
    }

    if (msg.type === "sync_tools") {
      if (
        !Array.isArray(msg.tools) ||
        !msg.tools.every(
          (tool) =>
            typeof tool === "object" &&
            tool !== null &&
            typeof tool.name === "string" &&
            typeof tool.description === "string",
        )
      ) {
        ws.send(
          JSON.stringify({ type: "error", message: "Invalid tools payload" } satisfies BridgeServerMessage),
        );
        return;
      }
      this.#setTools(msg.tools);
      return;
    }

    if (msg.type === "tool_result") {
      const pending = this.#pending.get(msg.id);
      if (!pending) return;
      this.#pending.delete(msg.id);
      if (
        typeof msg.result === "object" &&
        msg.result !== null &&
        "error" in msg.result &&
        typeof (msg.result as { error?: unknown }).error === "string"
      ) {
        pending.reject(new Error((msg.result as { error: string }).error));
      } else {
        pending.resolve(msg.result);
      }
    }
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    const ws = this.#ws;
    if (!ws || ws.readyState !== WebSocket.OPEN || !ws.data.authenticated) {
      throw new Error("No page connected");
    }

    const id = crypto.randomUUID();
    const msg: BridgeServerMessage = { type: "execute_tool", id, name, args };

    return new Promise((resolve, reject) => {
      this.#pending.set(id, { resolve, reject });
      try {
        ws.send(JSON.stringify(msg));
      } catch (err) {
        this.#pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  #setTools(tools: BridgeToolSummary[]): void {
    if (JSON.stringify(this.#tools) === JSON.stringify(tools)) return;
    this.#tools = tools;
    this.#onToolsChanged?.();
  }
}
