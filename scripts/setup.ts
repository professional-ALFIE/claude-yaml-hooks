#!/usr/bin/env bun

import { join, resolve } from "path";
import { existsSync, readFileSync, writeFileSync, readdirSync } from "fs";
import { homedir } from "os";

const CC_EVENTS = [
  "SessionStart",
  "UserPromptSubmit",
  "PreToolUse",
  "PermissionRequest",
  "PostToolUse",
  "PostToolUseFailure",
  "Notification",
  "SubagentStart",
  "SubagentStop",
  "Stop",
  "TeammateIdle",
  "TaskCompleted",
  "ConfigChange",
  "WorktreeCreate",
  "WorktreeRemove",
  "PreCompact",
  "SessionEnd",
] as const;

type CCEvent = (typeof CC_EVENTS)[number];

interface HookEntry {
  hooks: Array<{ type: string; command: string }>;
  matcher?: string;
}

interface Settings {
  hooks?: Record<string, HookEntry[]>;
  statusLine?: { type: string; command: string } | null;
  [key: string]: unknown;
}

function getSettingsPath(): string {
  const envPath_var = process.env.SETTINGS_PATH;
  if (envPath_var) return envPath_var;
  return join(homedir(), ".claude", "settings.json");
}

function loadSettings(settingsPath_var: string): Settings {
  if (!existsSync(settingsPath_var)) {
    return { hooks: {}, statusLine: null };
  }
  try {
    const content_var = readFileSync(settingsPath_var, "utf-8");
    return JSON.parse(content_var) as Settings;
  } catch {
    console.error(`Warning: Failed to parse ${settingsPath_var}, starting fresh`);
    return { hooks: {}, statusLine: null };
  }
}

function backupSettings(settingsPath_var: string): string {
  const backupPath_var = `${settingsPath_var}.bak.${Date.now()}`;
  const content_var = readFileSync(settingsPath_var, "utf-8");
  writeFileSync(backupPath_var, content_var);
  return backupPath_var;
}

function getScriptPath(): string {
  return resolve(import.meta.dir, "yaml-hooks.ts");
}

function runDryRun(settingsPath_var: string, scriptPath_var: string): void {
  console.log(`[DRY RUN] Registration plan for ${settingsPath_var}:`);
  console.log("");
  console.log(`Hooks to append (${CC_EVENTS.length} events):`);
  for (const event_var of CC_EVENTS) {
    console.log(`  - ${event_var} -> ${scriptPath_var}`);
  }
  console.log("");
  console.log("statusLine:");
  console.log(`  - ${scriptPath_var}`);
  console.log("");
  console.log("No files will be modified (dry-run mode)");
  process.exit(0);
}

function runRestore(settingsPath_var: string): void {
  const dir_var = settingsPath_var.substring(0, settingsPath_var.lastIndexOf("/"));
  const filename_var = settingsPath_var.substring(settingsPath_var.lastIndexOf("/") + 1);

  if (!existsSync(dir_var)) {
    console.error(`Error: Directory not found: ${dir_var}`);
    process.exit(1);
  }

  const allFiles_var = readdirSync(dir_var);
  const backups_var = allFiles_var
    .filter((f_var) => f_var.startsWith(`${filename_var}.bak.`))
    .sort();

  if (backups_var.length === 0) {
    console.error(`Error: No backup files found for ${settingsPath_var}`);
    process.exit(1);
  }

  const latestBackup_var = join(dir_var, backups_var[backups_var.length - 1]);
  const content_var = readFileSync(latestBackup_var, "utf-8");
  writeFileSync(settingsPath_var, content_var);
  console.log(`Restored ${settingsPath_var} from ${latestBackup_var}`);
  process.exit(0);
}

function runSetup(settingsPath_var: string, scriptPath_var: string): void {
  if (existsSync(settingsPath_var)) {
    const backupPath_var = backupSettings(settingsPath_var);
    console.log(`Backed up to: ${backupPath_var}`);
  }

  const settings_var = loadSettings(settingsPath_var);

  if (!settings_var.hooks) {
    settings_var.hooks = {};
  }

  for (const event_var of CC_EVENTS) {
    const existing_var: HookEntry[] = settings_var.hooks[event_var] ?? [];
    settings_var.hooks[event_var] = [
      ...existing_var,
      { hooks: [{ type: "command", command: scriptPath_var }] },
    ];
    console.log(`  Registered: ${event_var} -> ${scriptPath_var}`);
  }

  settings_var.statusLine = { type: "command", command: scriptPath_var };
  console.log(`  StatusLine -> ${scriptPath_var}`);

  writeFileSync(settingsPath_var, JSON.stringify(settings_var, null, 2));
  console.log(`\nSettings written to: ${settingsPath_var}`);
}

const args_var = process.argv.slice(2);
const isDryRun_var = args_var.includes("--dry-run");
const isRestore_var = args_var.includes("--restore");

const settingsPath_var = getSettingsPath();
const scriptPath_var = getScriptPath();

if (isDryRun_var) {
  runDryRun(settingsPath_var, scriptPath_var);
} else if (isRestore_var) {
  runRestore(settingsPath_var);
} else {
  runSetup(settingsPath_var, scriptPath_var);
}
