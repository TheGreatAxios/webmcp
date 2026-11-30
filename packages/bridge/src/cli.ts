#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BIN_NAME = process.platform === "win32" ? "webmcp-bridge.exe" : "webmcp-bridge";

/**
 * Locate the compiled Rust `webmcp-bridge` binary.
 * Checks `WEBMCP_BRIDGE_BIN`, local workspace `target/{release,debug}`, and `PATH`.
 */
export function resolveRustBridgeBinary(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const explicit = env.WEBMCP_BRIDGE_BIN?.trim();
  if (explicit && existsSync(explicit)) {
    return explicit;
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "..", "..", "..", "target", "release", BIN_NAME),
    resolve(here, "..", "..", "..", "target", "debug", BIN_NAME),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  const probe = spawnSync(process.platform === "win32" ? "where" : "which", [BIN_NAME], {
    encoding: "utf8",
  });
  if (probe.status === 0 && probe.stdout) {
    const first = probe.stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first && existsSync(first)) {
      return first;
    }
  }

  return null;
}

async function main(): Promise<void> {
  const rustBin = resolveRustBridgeBinary();
  if (rustBin) {
    const result = spawnSync(rustBin, process.argv.slice(2), { stdio: "inherit" });
    process.exit(result.status ?? 1);
  }

  // Fallback to the embedded Bun server when running under Bun without the Rust binary installed.
  if (typeof (globalThis as { Bun?: unknown }).Bun !== "undefined") {
    const [{ createMcpBridge }, { resolveBridgeOptions }] = await Promise.all([
      import("./mcp-server"),
      import("./security"),
    ]);
    const options = resolveBridgeOptions();
    const token = options.token?.trim();
    if (!token || token.length < 32) {
      throw new Error(
        "WEBMCP_BRIDGE_TOKEN is required and must contain at least 32 characters",
      );
    }
    const bridge = await createMcpBridge({ ...options, token });
    console.error(`[webmcp-bridge] listening on ws://${bridge.host}:${bridge.port}/ws`);
    await bridge.connectStdio();
    return;
  }

  console.error(
    "[webmcp-bridge] Rust binary not found on PATH.\n" +
      "Install it via: cargo install webmcp-server\n" +
      "Or download a prebuilt binary from https://github.com/TheGreatAxios/webmcp/releases\n" +
      "Or set WEBMCP_BRIDGE_BIN=/path/to/webmcp-bridge",
  );
  process.exit(1);
}

const isDirectEntry =
  typeof process !== "undefined" &&
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectEntry) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
