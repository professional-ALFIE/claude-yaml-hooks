import { spawn } from "child_process";
import type { HookExecutionResult } from "../types/index.js";

const MAX_BUFFER_SIZE = 10 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;
const SIGKILL_DELAY_MS = 3_000;

export interface ExecuteOptions {
  cwd: string;
  inputJson?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
}

export async function executeCommand(
  command: string,
  options: ExecuteOptions,
): Promise<HookExecutionResult> {
  try {
    return await spawnShellCommand(command, options);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { exitCode: 1, stdout: "", stderr: message };
  }
}

function spawnShellCommand(
  command: string,
  options: ExecuteOptions,
): Promise<HookExecutionResult> {
  return new Promise((resolve) => {
    let resolved = false;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let forceKillHandle: ReturnType<typeof setTimeout> | undefined;

    const safeResolve = (result: HookExecutionResult): void => {
      if (resolved) return;
      resolved = true;
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (forceKillHandle) clearTimeout(forceKillHandle);
      resolve(result);
    };

    const { cwd, inputJson, env: extraEnv, timeoutMs = DEFAULT_TIMEOUT_MS } =
      options;

    const mergedEnv = extraEnv
      ? { ...process.env, ...extraEnv }
      : { ...process.env };

    const proc = spawn("/bin/sh", ["-c", command], {
      cwd,
      // process.env is already string | undefined, and extraEnv is string-only.
      // We do not introduce non-string values, so this cast is safe.
      env: mergedEnv as NodeJS.ProcessEnv,
      stdio: ["pipe", "pipe", "pipe"],
      detached: true,
    });

    const stdoutBuffers: Buffer[] = [];
    const stderrBuffers: Buffer[] = [];
    let stdoutSize = 0;
    let stderrSize = 0;

    // Timeout: SIGTERM 전송 → SIGKILL_DELAY_MS 후 프로세스 그룹 SIGKILL
    timeoutHandle = setTimeout(() => {
      proc.kill("SIGTERM");
      forceKillHandle = setTimeout(() => {
        try {
          process.kill(-proc.pid!, "SIGKILL");
        } catch {
          // Process may already be dead — ignore
        }
      }, SIGKILL_DELAY_MS);
    }, timeoutMs);

    proc.stdout.on("data", (chunk: Buffer) => {
      if (stdoutSize < MAX_BUFFER_SIZE) {
        stdoutBuffers.push(chunk);
        stdoutSize += chunk.length;
      }
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      if (stderrSize < MAX_BUFFER_SIZE) {
        stderrBuffers.push(chunk);
        stderrSize += chunk.length;
      }
    });

    proc.on("close", (code: number | null) => {
      safeResolve({
        exitCode: code ?? 1,
        stdout: Buffer.concat(stdoutBuffers).toString("utf-8"),
        stderr: Buffer.concat(stderrBuffers).toString("utf-8"),
      });
    });

    proc.on("error", (err: Error) => {
      safeResolve({
        exitCode: 1,
        stdout: "",
        stderr: err.message,
      });
    });

    // stdin 에러 무시 — 프로세스가 먼저 종료될 수 있음
    proc.stdin.on("error", () => {
      // Intentionally ignored
    });

    if (inputJson) {
      proc.stdin.write(inputJson);
      proc.stdin.end();
    } else {
      proc.stdin.end();
    }
  });
}
