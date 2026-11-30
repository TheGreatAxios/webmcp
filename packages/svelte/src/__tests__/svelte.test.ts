import { afterEach, describe, expect, test } from "bun:test";
import { get } from "svelte/store";
import { awaitToolsStable } from "@thegreataxios/webmcp-core";
import {
  createWebMCPProvider,
  experimental_createWebMCPConfirm,
  experimental_useWebMCPGuardedTool,
  experimental_useWebMCPJourney,
  experimental_useWebMCPSync,
  useWaitForToolsUntil,
  useWebMCPTool,
} from "../index";

let activeProvider: ReturnType<typeof createWebMCPProvider> | null = null;

afterEach(() => {
  activeProvider?.destroy();
  activeProvider = null;
});

describe("@thegreataxios/webmcp-svelte", () => {
  test("createWebMCPProvider and useWebMCPTool manage lifecycle and AbortSignal", async () => {
    activeProvider = createWebMCPProvider({ name: "svelte-app", version: "1.0.0" });
    expect(activeProvider.available).toBe(true);

    let sawSignal = false;
    const handle = useWebMCPTool({
      name: "greet",
      title: "Greet",
      description: "Greets a user",
      outputSchema: { type: "object", properties: { greeting: { type: "string" } } },
      annotations: { readOnlyHint: true },
      handler: async ({ who }, options) => {
        sawSignal = options?.signal instanceof AbortSignal;
        return { greeting: `Hello ${String(who)}` };
      },
    });

    const [tool] = await document.modelContext!.getTools();
    expect(tool.name).toBe("greet");
    const raw = await document.modelContext!.executeTool(tool, { who: "Svelte" });
    expect(JSON.parse(raw)).toEqual({ greeting: "Hello Svelte" });
    expect(sawSignal).toBe(true);

    handle.dispose();
    expect(await document.modelContext!.getTools()).toHaveLength(0);
  });

  test("experimental_useWebMCPSync updates Svelte store when tool executes", async () => {
    activeProvider = createWebMCPProvider({ name: "svelte-sync" });
    const counter = experimental_useWebMCPSync({
      initial: { count: 0 },
      tools: {
        increment: {
          description: "Increment count",
          reducer: (state, { by }) => ({ count: state.count + Number(by ?? 1) }),
        },
      },
    });

    const [tool] = await document.modelContext!.getTools();
    await document.modelContext!.executeTool(tool, { by: 3 });
    expect(get(counter.state)).toEqual({ count: 3 });
    counter.dispose();
  });

  test("experimental_useWebMCPJourney filters exposed tools", async () => {
    activeProvider = createWebMCPProvider({ name: "svelte-journey" });
    const t1 = useWebMCPTool({
      name: "browse",
      description: "Browse",
      handler: async () => ({}),
    });
    const t2 = useWebMCPTool({
      name: "pay",
      description: "Pay",
      handler: async () => ({}),
    });

    const journey = experimental_useWebMCPJourney({
      name: "checkout",
      tools: ["pay"],
      active: true,
      registry: activeProvider.journeyRegistry,
    });

    const exposed = (await document.modelContext!.getTools()).map((t) => t.name);
    expect(exposed).toEqual(["pay"]);

    journey.dispose();
    t1.dispose();
    t2.dispose();
  });

  test("useWaitForToolsUntil integrates with awaitToolsStable", async () => {
    activeProvider = createWebMCPProvider({ name: "svelte-stable" });
    let done = false;
    useWaitForToolsUntil(
      new Promise<void>((r) =>
        setTimeout(() => {
          done = true;
          r();
        }, 10),
      ),
    );
    await awaitToolsStable();
    expect(done).toBe(true);
  });

  test("experimental_createWebMCPConfirm and guarded tool enforce HITL approval and fail closed", async () => {
    activeProvider = createWebMCPProvider({ name: "svelte-confirm" });
    const confirm = experimental_createWebMCPConfirm();
    let executed = 0;

    const guarded = experimental_useWebMCPGuardedTool({
      name: "delete_item",
      description: "Deletes an item",
      confirmQueue: confirm.queue,
      handler: async ({ id }) => {
        executed++;
        return { deleted: id };
      },
    });
    const unprovided = experimental_useWebMCPGuardedTool({
      name: "no_queue",
      description: "Fails closed",
      handler: async () => ({ ok: true }),
    });

    const tools = await document.modelContext!.getTools();
    const delTool = tools.find((t) => t.name === "delete_item")!;
    const failTool = tools.find((t) => t.name === "no_queue")!;

    // Fail closed without confirm queue
    const failRaw = await document.modelContext!.executeTool(failTool, {});
    expect(JSON.parse(failRaw)).toMatchObject({ isError: true });

    // Approve flow
    const pendingCall = document.modelContext!.executeTool(delTool, { id: "7" });
    const prompt = get(confirm.pending);
    expect(prompt?.tool).toBe("delete_item");
    prompt!.approve();
    expect(JSON.parse(await pendingCall)).toEqual({ deleted: "7" });
    expect(executed).toBe(1);

    // Dispose auto-declines pending call
    const declinedCall = document.modelContext!.executeTool(delTool, { id: "8" });
    confirm.dispose();
    expect(JSON.parse(await declinedCall)).toMatchObject({ isError: true });
    expect(executed).toBe(1);

    guarded.dispose();
    unprovided.dispose();
  });
});
