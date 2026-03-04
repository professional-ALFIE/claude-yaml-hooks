---
name: setup-yaml-hooks
description: >
  Setup yaml-hooks by registering 17 hook events + statusLine
  in ~/.claude/settings.json via bun run scripts/setup.ts.
  Use when user asks to setup yaml-hooks or register hooks.
---

# Setup YAML Hooks

이 스킬은 Claude Code의 `~/.claude/settings.json`에 **17개 훅 이벤트 + statusLine**을 `yaml-hooks.ts`로 자동 등록하는 셋업 가이드입니다.

## 실행 방법

```bash
bun run scripts/setup.ts
```

## 플래그

### `--dry-run`
실제 파일을 수정하지 않고 등록 예정 항목을 stdout에 출력합니다.

```bash
bun run scripts/setup.ts --dry-run
```

출력 예시:
```
[DRY RUN] Registration plan for ~/.claude/settings.json:

Hooks to append (17 events):
  - SessionStart -> yaml-hooks.ts
  - UserPromptSubmit -> yaml-hooks.ts
  ...
  - SessionEnd -> yaml-hooks.ts

StatusLine:
  - yaml-hooks.ts

No files will be modified (dry-run mode)
```

### `--restore`
가장 최근 백업 파일(`.bak.*`)에서 `settings.json`을 복원합니다.

```bash
bun run scripts/setup.ts --restore
```

## 등록되는 항목

### 17개 훅 이벤트

다음 이벤트들이 모두 `yaml-hooks.ts`의 절대 경로로 등록됩니다:

1. `SessionStart`
2. `UserPromptSubmit`
3. `PreToolUse`
4. `PermissionRequest`
5. `PostToolUse`
6. `PostToolUseFailure`
7. `Notification`
8. `SubagentStart`
9. `SubagentStop`
10. `Stop`
11. `TeammateIdle`
12. `TaskCompleted`
13. `ConfigChange`
14. `WorktreeCreate`
15. `WorktreeRemove`
16. `PreCompact`
17. `SessionEnd`

### statusLine

`yaml-hooks.ts`를 단일 커맨드로 등록합니다.

## 동작 방식

- **기존 훅 보존**: 기존 훅은 삭제되지 않고 **append** 방식으로 추가됩니다.
- **백업**: 수정 전 `{settingsPath}.bak.{timestamp}` 형태로 자동 백업됩니다.
- **절대 경로**: `yaml-hooks.ts`는 `scripts/` 디렉토리 기준의 절대 경로로 등록됩니다.
- **statusLine 덮어쓰기**: statusLine은 기존 값이 다르면 경고 후 교체됩니다.

## 주의사항

- 기존 훅은 **삭제되지 않습니다**. 동일 이벤트에 새 항목이 추가됩니다.
- 중복 실행 시 이미 등록된 훅은 건너뛰고 새 항목만 추가합니다.
- `--restore` 실행 전 백업 파일이 없으면 오류가 발생합니다.
- **Supply Chain 위험**: 프로젝트별 `.claude/hooks.yaml`은 외부 저장소에 포함될 수 있으므로, clone 후 해당 파일의 command를 반드시 검토하세요.
