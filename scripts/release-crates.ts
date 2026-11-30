#!/usr/bin/env bun
// Lockstep crates.io release for the WebMCP Rust workspace.
// Usage: bun scripts/release-crates.ts [--dry-run]
//
// Runs Rust verification gates, then publishes all 6 crates in L1 -> L2 -> L3 order:
//   webmcp-protocol -> webmcp-policy -> webmcp-auth -> webmcp-ws -> webmcp-mcp -> webmcp-bridge
// Already-published versions on crates.io are skipped automatically (resumable).
import { $ } from "bun";

const CRATE_PUBLISH_ORDER = [
  "webmcp-protocol",
  "webmcp-guard",
  "webmcp-auth",
  "webmcp-ws",
  "webmcp-mcp",
  "webmcp-bridge-cli",
] as const;

const dryRun = Bun.argv.includes("--dry-run");

const run = async (cmd: string) => {
  console.log(`$ ${cmd}`);
  if (dryRun) return;
  await $`sh -c ${cmd}`;
};

// 1. Preconditions
const dirty = (await $`git status --porcelain`.text()).trim();
if (dirty && !dryRun) {
  console.error("Refusing: working tree is dirty. Commit or stash first.");
  process.exit(1);
}

const cargoToml = await Bun.file("Cargo.toml").text();
const versionMatch = cargoToml.match(/\[workspace\.package\][\s\S]*?version\s*=\s*"([^"]+)"/);
if (!versionMatch) {
  console.error("Could not find [workspace.package].version in Cargo.toml");
  process.exit(1);
}
const version = versionMatch[1];
console.log(`Releasing Rust workspace v${version}${dryRun ? " (dry-run)" : ""}`);

// 2. Verification gates
await run("cargo fmt --all -- --check");
await run("cargo run -p arch-lint -- check");
await run("cargo test --workspace");
await run("cargo clippy --workspace --all-targets -- -D warnings");

// 3. Publish in topological order (L1 -> L2 -> L3)
for (const crate of CRATE_PUBLISH_ORDER) {
  const resp = await fetch(`https://crates.io/api/v1/crates/${crate}/${version}`, {
    headers: { "User-Agent": "webmcp-release-script (https://github.com/TheGreatAxios/webmcp)" },
  }).catch(() => null);

  if (resp?.ok) {
    console.log(`~ ${crate}@${version} already published on crates.io, skipping`);
    continue;
  }

  await run(`cargo publish -p ${crate}`);
  if (!dryRun) {
    // Allow crates.io sparse index to propagate before publishing dependent crates.
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

console.log(`\nDone releasing crates v${version}.`);
