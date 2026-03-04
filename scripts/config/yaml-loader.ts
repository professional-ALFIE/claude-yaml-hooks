/**
 * YAML configuration file loader
 *
 * Loads and parses YAML hook configuration files from two paths:
 *   1. ~/.claude/hooks.yaml (global)
 *   2. {cwd}/.claude/hooks.yaml (project)
 *
 * Event keys are case-insensitive (preToolUse, PRETOOLUSE, PreToolUse → "PreToolUse").
 * statusLine is extracted separately from hook events.
 */

import * as fs from "fs";
import { homedir } from "os";
import * as path from "path";
import * as yaml from "js-yaml";
import type { CCEventName, HookEntry, YamlHookConfig } from "../types/index.js";
import { EVENT_NAME_MAP } from "../types/index.js";

/**
 * Result of loading a single YAML file.
 * config: parsed hook entries per event name
 * statusLine: list of status line commands (empty if not specified)
 */
export interface YamlLoadResult {
  config: YamlHookConfig;
  statusLine: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalize an event key (case-insensitive) to a canonical CCEventName.
 * Returns null if the key is not a known event.
 */
export function normalizeEventName(key: string): CCEventName | null {
  const lowercase = key.toLowerCase();
  const mapped = EVENT_NAME_MAP[lowercase];
  return mapped ?? null;
}

/**
 * Load and parse a single YAML file.
 * Returns null if the file does not exist or parsing fails.
 */
export function loadSingleYaml(filePath: string): YamlLoadResult | null {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  let content: string;
  try {
    content = fs.readFileSync(filePath, "utf-8");
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[yaml-loader] Failed to read ${filePath}: ${msg}`);
    return null;
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[yaml-loader] Failed to parse YAML ${filePath}: ${msg}`);
    return null;
  }

  if (!isRecord(parsed)) {
    return null;
  }

  const config: YamlHookConfig = {};
  let statusLine: string[] = [];

  for (const [key, value] of Object.entries(parsed)) {
    // statusLine is a special top-level key, not a hook event
    if (key.toLowerCase() === "statusline") {
      if (Array.isArray(value)) {
        statusLine = value.filter((v): v is string => typeof v === "string");
      } else if (typeof value === "string") {
        statusLine = [value];
      }
      continue;
    }

    const eventName = normalizeEventName(key);
    if (eventName === null) {
      console.error(
        `[yaml-loader] Unknown event key "${key}" in ${filePath} — skipping`
      );
      continue;
    }

    if (!Array.isArray(value)) {
      console.error(
        `[yaml-loader] Event "${key}" in ${filePath} is not an array — skipping`
      );
      continue;
    }

    const entries: HookEntry[] = (
      value as unknown[]
    )
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => {
        const command = item["command"];
        if (typeof command !== "string" || command.length === 0) {
          return null;
        }

        const matcher = typeof item["matcher"] === "string" ? item["matcher"] : undefined;

        const timeout = item["timeout"];
        const validTimeout =
          typeof timeout === "number" && Number.isFinite(timeout) && timeout > 0
            ? timeout
            : undefined;

        const entry: HookEntry = {
          command,
          ...(matcher !== undefined ? { matcher } : {}),
          ...(validTimeout !== undefined ? { timeout: validTimeout } : {}),
        };

        return entry;
      })
      .filter((entry): entry is HookEntry => entry !== null);

    config[eventName] = entries;
  }

  return { config, statusLine };
}

/**
 * Load YAML hook configs from the two standard paths (global + project).
 * Returns [globalResult, projectResult] — each element is null if not found/unparseable.
 */
export function loadYamlConfigs(cwd: string): [YamlLoadResult | null, YamlLoadResult | null] {
  const globalPath = path.join(homedir(), ".claude", "hooks.yaml");
  const projectPath = path.join(cwd, ".claude", "hooks.yaml");

  return [loadSingleYaml(globalPath), loadSingleYaml(projectPath)];
}
