export type CCEventName =
  | "SessionStart"
  | "UserPromptSubmit"
  | "PreToolUse"
  | "PermissionRequest"
  | "PostToolUse"
  | "PostToolUseFailure"
  | "Notification"
  | "SubagentStart"
  | "SubagentStop"
  | "Stop"
  | "TeammateIdle"
  | "TaskCompleted"
  | "ConfigChange"
  | "WorktreeCreate"
  | "WorktreeRemove"
  | "PreCompact"
  | "SessionEnd";

export const CC_EVENT_NAMES: CCEventName[] = [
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
];

export const EVENT_NAME_MAP: Record<string, CCEventName> = {
  sessionstart: "SessionStart",
  userpromptsubmit: "UserPromptSubmit",
  pretooluse: "PreToolUse",
  permissionrequest: "PermissionRequest",
  posttooluse: "PostToolUse",
  posttoolusefailure: "PostToolUseFailure",
  notification: "Notification",
  subagentstart: "SubagentStart",
  subagentstop: "SubagentStop",
  stop: "Stop",
  teammateidle: "TeammateIdle",
  taskcompleted: "TaskCompleted",
  configchange: "ConfigChange",
  worktreecreate: "WorktreeCreate",
  worktreeremove: "WorktreeRemove",
  precompact: "PreCompact",
  sessionend: "SessionEnd",
};

export interface HookEntry {
  matcher?: string;
  command: string;
  timeout?: number;
}

export type YamlHookConfig = Partial<Record<CCEventName, HookEntry[]>>;

export interface HookExecutionResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type StatusLineConfig = string[];
