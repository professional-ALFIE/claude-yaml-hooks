/**
 * Configuration merger for combining global + project YAML hook configs
 *
 * Loads hook configurations from two YAML sources (global + project) and
 * merges them by accumulating HookEntry[] arrays per event type:
 *
 *   1. ~/.claude/hooks.yaml          (global)
 *   2. {cwd}/.claude/hooks.yaml      (project)
 *
 * Same event hooks from multiple sources are all included (no dedup).
 * Execution order: global first, project second.
 */

import type { YamlHookConfig } from "../types/index.js";
import { loadYamlConfigs, type YamlLoadResult } from "./yaml-loader.js";

/**
 * Combined result of merging all YAML sources.
 * config: accumulated hook entries per event name
 * statusLine: accumulated status line commands from all sources
 */
export interface MergedConfig {
  config: YamlHookConfig;
  statusLine: string[];
}

/**
 * Accumulate multiple YamlLoadResult objects into a single MergedConfig.
 *
 * For each event type, concatenates HookEntry[] arrays from all sources
 * in order. statusLine arrays are also concatenated in order.
 * null results are skipped.
 *
 * If all results are null, returns { config: {}, statusLine: [] }.
 *
 * @param results - Array of YamlLoadResult (or null) in merge order
 * @returns MergedConfig with all hooks and statusLines accumulated
 */
export function accumulateConfigs(
  results: (YamlLoadResult | null)[]
): MergedConfig {
  const config: YamlHookConfig = {};
  let statusLine: string[] = [];

  for (const result of results) {
    if (result === null) {
      continue;
    }

    for (const [eventKey, entries] of Object.entries(result.config)) {
      const event = eventKey as keyof YamlHookConfig;
      if (entries && entries.length > 0) {
        config[event] = [...(config[event] ?? []), ...entries];
      }
    }

    if (result.statusLine.length > 0) {
      statusLine = [...statusLine, ...result.statusLine];
    }
  }

  return { config, statusLine };
}

/**
 * Load YAML configs from global + project paths and merge them.
 *
 * 1. Calls loadYamlConfigs(cwd) → [globalResult, projectResult]
 * 2. Calls accumulateConfigs([globalResult, projectResult])
 * 3. Returns MergedConfig
 *
 * @param cwd - Current working directory (project root)
 * @returns MergedConfig with accumulated hooks and statusLines
 */
export function loadMergedConfig(cwd: string): MergedConfig {
  const results = loadYamlConfigs(cwd);
  return accumulateConfigs(results);
}
