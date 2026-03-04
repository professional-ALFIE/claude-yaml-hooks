#!/usr/bin/env bun
import { loadMergedConfig } from "./config/config-merger.js";
import { normalizeEventName } from "./config/yaml-loader.js";
import { dispatchHooks, dispatchStatusLine } from "./executor/dispatcher.js";

async function main(): Promise<void> {
  const stdinText = await Bun.stdin.text();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stdinText || "{}");
  } catch {
    console.error("[yaml-hooks] Failed to parse stdin JSON");
    process.exit(0);
  }

  const cwd = process.cwd();
  const merged = loadMergedConfig(cwd);
  const hookEventName = parsed.hook_event_name as string | undefined;

  if (hookEventName) {
    const eventName = normalizeEventName(hookEventName);
    if (!eventName) {
      process.exit(0);
    }
    const result = await dispatchHooks(eventName, merged.config, stdinText, cwd);
    if (result.stdout) {
      process.stdout.write(result.stdout);
    }
    process.exit(result.exitCode);
  } else {
    if (merged.statusLine.length === 0) {
      process.exit(0);
    }
    const output = await dispatchStatusLine(merged.statusLine, stdinText, cwd);
    if (output) {
      process.stdout.write(output);
    }
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("[yaml-hooks] Unexpected error:", err);
  process.exit(0);
});
