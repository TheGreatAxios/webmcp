import { describe, expect, test } from "bun:test";
import { resolveRustBridgeBinary } from "../cli";

describe("resolveRustBridgeBinary", () => {
  test("respects explicit WEBMCP_BRIDGE_BIN when file exists", () => {
    const found = resolveRustBridgeBinary({ WEBMCP_BRIDGE_BIN: import.meta.path });
    expect(found).toBe(import.meta.path);
  });

  test("ignores non-existent WEBMCP_BRIDGE_BIN", () => {
    const found = resolveRustBridgeBinary({ WEBMCP_BRIDGE_BIN: "/nonexistent/webmcp-bridge-bin" });
    expect(found).not.toBe("/nonexistent/webmcp-bridge-bin");
  });
});
