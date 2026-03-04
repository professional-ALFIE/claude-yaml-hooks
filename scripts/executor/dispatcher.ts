import type { CCEventName, StdinPayload, YamlHookConfig } from "../types/index.js";
import { executeCommand } from "./command-executor.js";

function globToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const regexStr = escaped.replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${regexStr}$`);
}

function globMatch(pattern: string, str: string): boolean {
  return globToRegex(pattern).test(str);
}

function extractToolName(stdinJson: string): string | undefined {
  try {
    const payload = JSON.parse(stdinJson) as StdinPayload;
    return typeof payload.tool_name === "string" ? payload.tool_name : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Match a CC tool name against a matcher pattern.
 *
 * Rules:
 * - matcher === undefined → catch-all (true)
 * - toolName === undefined → no tool context (false)
 * - /regex/ form: treated as RegExp only when matcher is a single regex literal
 * - pipe "|" separator: OR match across parts
 * - "*" containing: glob match
 * - otherwise: exact string comparison
 */
export function matchesCCMatcher(
  matcher: string | undefined,
  toolName: string | undefined,
): boolean {
  if (matcher === undefined) return true;
  if (toolName === undefined) return false;

  const trimmedMatcher = matcher.trim();
  if (
    trimmedMatcher.startsWith("/")
    && trimmedMatcher.endsWith("/")
    && trimmedMatcher.length > 2
  ) {
    try {
      const regexStr = trimmedMatcher.slice(1, -1);
      return new RegExp(regexStr).test(toolName);
    } catch {
      return false;
    }
  }

  const parts = matcher.split("|");
  return parts.some((part) => {
    const trimmed = part.trim();

    // glob form
    if (trimmed.includes("*")) {
      return globMatch(trimmed, toolName);
    }

    // exact match
    return trimmed === toolName;
  });
}

/**
 * Dispatch hooks for a given CC event.
 *
 * - Looks up config[event] → HookEntry[]
 * - Filters by matcher against tool_name from stdinJson
 * - Executes all matching entries in parallel (Promise.all)
 * - Returns max exit code and combined stdout
 */
export async function dispatchHooks(
  event: CCEventName,
  config: YamlHookConfig,
  stdinJson: string,
  cwd: string,
): Promise<{ exitCode: number; stdout: string }> {
  const entries = config[event];
  if (!entries || entries.length === 0) {
    return { exitCode: 0, stdout: "" };
  }

  const toolName = extractToolName(stdinJson);

  const filtered = entries.filter((e) => matchesCCMatcher(e.matcher, toolName));
  if (filtered.length === 0) {
    return { exitCode: 0, stdout: "" };
  }

  const results = await Promise.all(
    filtered.map((entry) =>
      executeCommand(entry.command, {
        cwd,
        inputJson: stdinJson,
        timeoutMs: entry.timeout,
      }),
    ),
  );

  const exitCode = Math.max(...results.map((r) => r.exitCode));
  const stdout = results
    .map((r) => r.stdout.trimEnd())
    .filter((s) => s)
    .join("\n");

  return { exitCode, stdout };
}

/**
 * Execute statusLine entries sequentially.
 *
 * - Each entry is a shell command string
 * - Successful commands (exitCode 0) have their stdout collected
 * - Failed commands are skipped (stdout omitted), execution continues
 * - Returns all collected stdouts joined by newline
 */
export async function dispatchStatusLine(
  entries: string[],
  stdinJson: string,
  cwd: string,
): Promise<string> {
  const stdouts: string[] = [];

  for (const entry of entries) {
    const result = await executeCommand(entry, { cwd, inputJson: stdinJson });
    if (result.exitCode === 0 && result.stdout) {
      stdouts.push(result.stdout);
    }
  }

  return stdouts.join("\n");
}
