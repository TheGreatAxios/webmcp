import { describe, expect, test } from "bun:test";
import type { ServerWebSocket } from "bun";
import { PageSession } from "../session";

describe("PageSession", () => {
  test("stores tools after sync", () => {
    let changes = 0;
    const session = new PageSession(() => changes++);
    const ws = createMockWs();
    session.setSocket(ws as unknown as ServerWebSocket<{ authenticated: boolean }>);

    session.handleMessage(
      JSON.stringify({ type: "auth", token: "secret" }),
      "secret",
    );
    session.handleMessage(
      JSON.stringify({
        type: "sync_tools",
        tools: [{ name: "ping", description: "Ping" }],
      }),
      "secret",
    );

    expect(session.getTools()).toHaveLength(1);
    expect(session.isConnected()).toBe(true);
    expect(changes).toBe(1);

    session.handleMessage(
      JSON.stringify({
        type: "sync_tools",
        tools: [{ name: "ping", description: "Ping" }],
      }),
      "secret",
    );
    expect(changes).toBe(1);

    session.clearSocket();
    expect(session.getTools()).toEqual([]);
    expect(changes).toBe(2);
  });

  test("rejects invalid auth token", () => {
    const session = new PageSession();
    const ws = createMockWs();
    session.setSocket(ws as unknown as ServerWebSocket<{ authenticated: boolean }>);

    session.handleMessage(JSON.stringify({ type: "auth", token: "wrong" }), "secret");
    expect(ws.closeCalled).toBe(true);
  });

  test("rejects executeTool asynchronously when disconnected", async () => {
    const session = new PageSession();
    await expect(session.executeTool("ping", {})).rejects.toThrow("No page connected");
  });

  test("clears stale tools and pending calls on socket replacement and ignores stale close", async () => {
    const session = new PageSession();
    const ws1 = createMockWs();
    const ws2 = createMockWs();
    const s1 = ws1 as unknown as ServerWebSocket<{ authenticated: boolean }>;
    const s2 = ws2 as unknown as ServerWebSocket<{ authenticated: boolean }>;

    session.setSocket(s1);
    session.handleMessage(JSON.stringify({ type: "auth", token: "secret" }), "secret", s1);
    session.handleMessage(
      JSON.stringify({ type: "sync_tools", tools: [{ name: "t1", description: "T1" }] }),
      "secret",
      s1,
    );
    const pending = session.executeTool("t1", {});

    session.setSocket(s2);
    await expect(pending).rejects.toThrow("Page replaced by new connection");
    expect(session.getTools()).toEqual([]);

    // Closing replaced socket must not clear active socket s2
    session.clearSocket(s1);
    expect(session.isConnected()).toBe(true);
  });

  test("handles malformed JSON and invalid sync_tools payloads without throwing", () => {
    const session = new PageSession();
    const ws = createMockWs();
    const sock = ws as unknown as ServerWebSocket<{ authenticated: boolean }>;
    session.setSocket(sock);

    expect(() => session.handleMessage("{bad", "secret", sock)).not.toThrow();
    expect(() => session.handleMessage("null", "secret", sock)).not.toThrow();

    session.handleMessage(JSON.stringify({ type: "auth", token: "secret" }), "secret", sock);
    expect(() =>
      session.handleMessage(JSON.stringify({ type: "sync_tools", tools: "not-an-array" }), "secret", sock),
    ).not.toThrow();
    expect(session.getTools()).toEqual([]);
  });
});

function createMockWs() {
  const sent: string[] = [];
  let closeCalled = false;
  const ws = {
    data: { authenticated: false },
    readyState: WebSocket.OPEN,
    send: (msg: string) => sent.push(msg),
    close: () => {
      closeCalled = true;
    },
    closeCalled: false,
  };
  Object.defineProperty(ws, "closeCalled", {
    get: () => closeCalled,
  });
  return ws as typeof ws & { closeCalled: boolean };
}
