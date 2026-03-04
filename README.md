# claude-yaml-hooks

> YAML 기반 선언적 Claude Code 훅 시스템

## Prerequisites (필수 조건)
- bun 런타임 필수 (`#!/usr/bin/env bun`)

## 설치
### 로컬 개발
```
claude --plugin-dir ./claude-yaml-hooks
```
### Marketplace
```
/plugin marketplace add owner/claude-yaml-hooks
/plugin install claude-yaml-hooks@marketplace
```

## 셋업 (Settings 등록)
플러그인 설치 후 셋업 스킬과 스크립트를 통해 `~/.claude/settings.json`에 17개 훅 이벤트와 statusLine을 등록한다.
```bash
bun run scripts/setup.ts
# dry-run 먼저 확인:
bun run scripts/setup.ts --dry-run
```

## YAML 구조
### 파일 위치
- `~/.claude/hooks.yaml` — 글로벌 설정
- `{프로젝트}/.claude/hooks.yaml` — 프로젝트별 설정 (글로벌과 누적)

### 문법
- 최상위 `hooks:` 래핑 없음
- 이벤트 키: PascalCase, 대소문자 무관 처리
- matcher: 파이프 `|` OR, glob `*`, 정규식 `/pattern/`
- matcher 없음이면 해당 이벤트 전체 처리

### 예시
```yaml
PreToolUse:
  - matcher: "Edit|Write"
    command: "echo 'editing file'"
  - matcher: "Bash"
    command: "~/.claude/hooks/bash-check.sh"
    timeout: 5000   # ms

Stop:
  - command: "echo 'session idle'"

statusLine:
  - "~/.claude/statusline/my-script.sh"
  - "bunx @owloops/claude-powerline@latest"
```

## 17개 이벤트 테이블
| 이벤트명 | 설명 | 비고 |
|---------|------|------|
| SessionStart | 세션 시작 시 | |
| UserPromptSubmit | 사용자 프롬프트 제출 시 | |
| PreToolUse | 도구 사용 전 | matcher로 도구 필터링 가능 |
| PermissionRequest | 권한 요청 시 | |
| PostToolUse | 도구 사용 후 | |
| PostToolUseFailure | 도구 사용 실패 후 | |
| Notification | 알림 발생 시 | |
| SubagentStart | 서브에이전트 시작 시 | |
| SubagentStop | 서브에이전트 종료 시 | |
| Stop | 세션 유휴 시 | |
| TeammateIdle | 팀원 유휴 시 | |
| TaskCompleted | 태스크 완료 시 | |
| ConfigChange | 설정 변경 시 | 문서상 미확인 |
| WorktreeCreate | 워크트리 생성 시 | 문서상 미확인 |
| WorktreeRemove | 워크트리 제거 시 | 문서상 미확인 |
| PreCompact | 컴팩션 전 | |
| SessionEnd | 세션 종료 시 | |

## statusLine 사용법
- YAML `statusLine` 키에 커맨드 배열을 넣는다.
- 배열 순서대로 순차 실행하며 stdout을 합산 출력한다.
- 개별 실패 시 해당 출력만 생략하고 나머지는 계속 실행한다.

## Exit Code 의미
| 코드 | 의미 |
|------|------|
| 0 | 성공, 계속 진행 |
| 1 | stdout을 AI에게 전달 (경고/컨텍스트) |
| 2 | 작업 차단 |

여러 훅 실행 시 최대 exit code를 사용한다.

## YAML 탐색 및 병합
- 글로벌 후 프로젝트 순서로 모두 로드해 누적한다.
- 같은 이벤트에 여러 소스가 있으면 전부 실행하며 중복 제거는 없다.
- 기존 settings.json 훅과 병행 실행을 허용한다.

## 보안 주의사항

### Supply Chain 위험
프로젝트별 `.claude/hooks.yaml`은 프로젝트 디렉토리에 위치하므로,
**git clone한 외부 프로젝트에 악의적 hooks.yaml이 포함될 수 있습니다.**

- 신뢰하지 않는 프로젝트를 clone한 후 `.claude/hooks.yaml` 파일이 있는지 확인하세요.
- 해당 파일의 command가 안전한지 직접 검토하세요.
- 글로벌 설정(`~/.claude/hooks.yaml`)은 사용자만 접근 가능하므로 이 위험에 해당하지 않습니다.

## v1 미지원 기능 (Must NOT Have)
- matcher DSL 확장 없음
- 커맨드 결과 후처리 템플릿 없음
- YAML 스키마 validator 없음
- 캐싱 없음
