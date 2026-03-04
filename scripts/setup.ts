#!/usr/bin/env bun

import { basename, dirname, join, resolve } from "path";
import { existsSync, readFileSync, writeFileSync, readdirSync } from "fs";
import { homedir } from "os";
import { CC_EVENT_NAMES } from "./types/index.js";

interface SettingsHookEntry {
  hooks: Array<{ type: string; command: string }>;
  matcher?: string;
}

interface Settings {
  hooks?: Record<string, SettingsHookEntry[]>;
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

function getCommand(scriptPath_var: string): string {
  return `bun "${scriptPath_var}"`;
}

function runDryRun(settingsPath_var: string, command_var: string): void {
  console.log(`[DRY RUN] Registration plan for ${settingsPath_var}:`);
  console.log("");
  console.log(`Hooks to append (${CC_EVENT_NAMES.length} events):`);
  for (const event_var of CC_EVENT_NAMES) {
    console.log(`  - ${event_var} -> ${command_var}`);
  }
  console.log("");
  console.log("statusLine:");
  console.log(`  - ${command_var}`);
  console.log("");
  console.log("No files will be modified (dry-run mode)");
  process.exit(0);
}

function runRestore(settingsPath_var: string): void {
  const dir_var = dirname(settingsPath_var);
  const filename_var = basename(settingsPath_var);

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

function runSetup(settingsPath_var: string, command_var: string): void {
  if (existsSync(settingsPath_var)) {
    const backupPath_var = backupSettings(settingsPath_var);
    console.log(`Backed up to: ${backupPath_var}`);
  }

  const settings_var = loadSettings(settingsPath_var);
  let registeredCount_var = 0;
  let skippedCount_var = 0;

  if (!settings_var.hooks) {
    settings_var.hooks = {};
  }

  for (const event_var of CC_EVENT_NAMES) {
    const existing_var: SettingsHookEntry[] = settings_var.hooks[event_var] ?? [];
    const existingCommands_var = existing_var.flatMap((entry_var) => {
      if (!Array.isArray(entry_var.hooks)) return [];
      return entry_var.hooks
        .map((hook_var) => hook_var.command)
        .filter((hookCommand_var): hookCommand_var is string => typeof hookCommand_var === "string");
    });

    if (existingCommands_var.includes(command_var)) {
      skippedCount_var += 1;
      console.log(`  Skipped: ${event_var} (already registered)`);
      continue;
    }

    settings_var.hooks[event_var] = [
      ...existing_var,
      { hooks: [{ type: "command", command: command_var }] },
    ];
    registeredCount_var += 1;
    console.log(`  Registered: ${event_var} -> ${command_var}`);
  }

  if (settings_var.statusLine?.type === "command" && settings_var.statusLine.command === command_var) {
    skippedCount_var += 1;
    console.log("  StatusLine skipped (already registered)");
  } else {
    const hasDifferentStatusLine_var =
      settings_var.statusLine != null &&
      (settings_var.statusLine.type !== "command" || settings_var.statusLine.command !== command_var);
    if (hasDifferentStatusLine_var) {
      console.warn("Warning: Existing statusLine will be replaced. Use --restore to revert.");
    }
    settings_var.statusLine = { type: "command", command: command_var };
    registeredCount_var += 1;
    console.log(`  StatusLine -> ${command_var}`);
  }

  writeFileSync(settingsPath_var, JSON.stringify(settings_var, null, 2));
  console.log(`\nSummary: registered ${registeredCount_var}, skipped ${skippedCount_var}`);
  console.log(`\nSettings written to: ${settingsPath_var}`);
}

const args_var = process.argv.slice(2);
const isDryRun_var = args_var.includes("--dry-run");
const isRestore_var = args_var.includes("--restore");

const settingsPath_var = getSettingsPath();
const scriptPath_var = getScriptPath();
const command_var = getCommand(scriptPath_var);

if (isDryRun_var) {
  runDryRun(settingsPath_var, command_var);
} else if (isRestore_var) {
  runRestore(settingsPath_var);
} else {
  runSetup(settingsPath_var, command_var);
}
