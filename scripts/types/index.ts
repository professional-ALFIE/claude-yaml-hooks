export const CC_EVENT_NAMES = [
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

export type CCEventName = (typeof CC_EVENT_NAMES)[number];

type EventNameMap = Record<Lowercase<CCEventName>, CCEventName> &
  Record<string, CCEventName | undefined>;

export const EVENT_NAME_MAP: EventNameMap = {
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

/** CC가 stdin으로 전달하는 JSON payload 공통 구조 */
export interface StdinPayload {
  /** 훅 모드: 이벤트명 존재. statusLine 모드: undefined */
  hook_event_name?: string;
  /** PreToolUse / PostToolUse 등에서 도구명 */
  tool_name?: string;
  /** 기타 CC가 전달하는 필드 (확장 가능) */
  [key: string]: unknown;
}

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
