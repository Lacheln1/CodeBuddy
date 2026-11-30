# CodeBuddy

**작업 하나를 탐색 → 계획 → 사람 승인 → 구현 → 병렬 리뷰 → 판정까지, 서브에이전트 팀으로 처리하는 Claude Code 플러그인.**

```
/codebuddy 가위바위보 프로그램에서 가위만 나오는 버그를 수정해줘
```

파일 위치를 몰라도 됩니다. 탐색 에이전트가 원인 코드를 찾습니다. 그다음 계획을 세워 승인을 받고, 버그를 **먼저 재현해 증명한 뒤** 고칩니다. 마지막으로 리뷰어 여러 명이 동시에 검토하고, judge가 실제 코드와 대조해 오탐을 걸러 냅니다. 모든 실행은 `report.json`으로 남고, [리포트 뷰어](viewer/)에서 열어 볼 수 있습니다.

## 왜 만들었나

신입이 실무에 들어가면 낯선 코드베이스에서 작은 작업을 빠르게, 그리고 **검증된 상태로** 끝내야 합니다. 이 플러그인은 그 과정을 에이전트 팀으로 구성한 것입니다. 회사가 제공하는 Claude Code 환경(Team·Enterprise 플랜이나 API)에 설치해 그대로 쓸 수 있습니다. 특정 계정이나 API 키에 묶여 있지 않고, 실행한 세션의 인증과 모델을 그대로 따릅니다.

## 설치

```
/plugin marketplace add Lacheln1/CodeBuddy
/plugin install codebuddy@codebuddy
```

로컬에서 시험할 때는 `claude --plugin-dir ./plugins/codebuddy`로 실행합니다.

## 사용법

```
# 자연어 요청
/codebuddy 로그인 폼에 비밀번호 표시 토글 추가해줘

# GitHub 이슈 (gh CLI 필요)
/codebuddy #42
/codebuddy https://github.com/org/repo/issues/42

# 역할별 모델 지정 (지정하지 않은 역할은 세션 모델을 따름)
/codebuddy 가위만 나오는 버그 고쳐줘. 리뷰는 sonnet, 계획·구현·판정은 opus

# 승인 단계 생략 (Eval·데모용)
/codebuddy ... --auto-approve

# 이미 고친 코드를 PR 전에 검토만
/codebuddy:review main
```

## 동작 흐름

```
요청 ─▶ 탐색 ×1~3 (병렬) ─▶ 계획 ─▶ [사람 승인] ─▶ 구현 (재현 → 수정 → 검증)
                                                         │
     리포트 ◀─ 수정 루프 (최대 1회) ◀─ 판정 ◀─ 리뷰 ×2~5 (병렬) ◀─┘
```

| 단계 | 에이전트 | 하는 일 |
|---|---|---|
| 탐색 | `explorer` | 영역(원인 코드 / 호출부 / 실행·테스트 방법)을 나눠 병렬 탐색. 작은 프로젝트는 1개만 |
| 계획 | `planner` | 변경 파일, 재현 방법, 완료 기준. 모호한 점은 질문으로 남김 |
| 승인 | (사람) | 계획과 역할별 모델 표를 보고 승인 / 수정 / 중단. **승인 전에는 파일을 고치지 않음** |
| 구현 | `implementer` | 버그면 재현부터. 수정 전에 재현이 실패하지 않으면 원인을 잘못 짚은 것으로 보고 멈춤 |
| 리뷰 | `code-reviewer` `security-auditor` `performance-analyzer` `test-reviewer` `doc-writer` | diff를 보고 필요한 리뷰어만 골라 동시에 실행. 읽기 전용 |
| 판정 | `judge` | 지적마다 코드를 열어 사실 여부, 변경 범위 안인지를 확인. 중복은 묶음 |

## 설계 결정

- **오케스트레이션은 스킬이 맡는다.** 서브에이전트는 다른 서브에이전트를 부를 수 없습니다. 그래서 병렬 실행과 단계 전환은 메인 스레드에서 도는 [`SKILL.md`](plugins/codebuddy/skills/codebuddy/SKILL.md)가 합니다.
- **병렬은 필요할 때만.** 탐색자 수와 리뷰어 구성은 프로젝트 크기와 diff 내용으로 정합니다. 문서만 바뀌었으면 테스트 리뷰어를 띄우지 않는 식입니다. 뺀 리뷰어와 이유도 리포트에 남깁니다.
- **에이전트가 적은 숫자를 믿지 않는다.** 시간, 토큰, 실제 실행 모델은 Claude Code 훅([`log-event.mjs`](plugins/codebuddy/scripts/log-event.mjs))이 기록합니다. [`finalize-report.mjs`](plugins/codebuddy/scripts/finalize-report.mjs)가 그 기록으로 타임라인을 만들고 스키마를 검증합니다. 실제 모델은 서브에이전트 transcript에서 읽으므로, 모델 지정이 정말 적용됐는지 확인할 수 있습니다.
- **리뷰 결과는 판정을 거쳐야 "확인됨".** 병렬 리뷰어는 서로 겹치고 가끔 틀립니다. judge가 코드와 대조해 기존 문제나 위치가 틀린 지적을 기각합니다.
- **최소 권한.** 탐색·계획·리뷰·판정 에이전트는 Read/Grep/Glob만 씁니다. 파일을 바꾸는 건 implementer뿐입니다. 커밋, 푸시, 의존성 설치는 금지했고 마지막 커밋은 사람이 합니다.
- **사용량 관리.** 모델은 기본적으로 세션을 따르고, 역할별로 낮출 수 있습니다 (예: 리뷰는 haiku). 리뷰 범위는 diff로 한정하고 수정 루프는 1회까지입니다.

## 실행 예시

[`examples/rps`](examples/rps/)를 복사본에서 실행한 실제 기록입니다. 세션 모델은 sonnet, "리뷰는 haiku"로 지정했습니다. 뷰어의 샘플로 열어 볼 수 있습니다.

- 탐색 1 → 계획 1 → 구현 1 → 리뷰 3 (동시 실행, haiku) → 판정 1. 전체 약 5분, 서브에이전트 토큰 약 7.1만
- 원인: `Math.floor(Math.random()) * 3`의 괄호 위치. 수정은 `game.js` 한 줄
- 재현 스크립트: 수정 전 실패 → 수정 후 300회 분포 `가위 100 / 바위 93 / 보 107`로 통과
- judge가 지적 4건을 기각. 2건은 이번 diff와 무관한 기존 코드 문제로 정상 판정이었습니다. 나머지 2건은 재현 스크립트에 대한 지적을 범위 밖으로 잘못 판단한 것이라, judge 규칙을 고쳤습니다 ([EVAL.md](EVAL.md))

## 구조

```
.claude-plugin/marketplace.json      이 레포 자체가 플러그인 마켓플레이스
plugins/codebuddy/
  agents/                            서브에이전트 9개 (모두 model: inherit)
  skills/codebuddy/SKILL.md          /codebuddy 오케스트레이터
  skills/review/SKILL.md             /codebuddy:review
  hooks/hooks.json                   서브에이전트 시작·종료 기록
  scripts/                           훅 로거, 리포트 마무리·검증 (Node만 필요, 의존성 없음)
  schemas/report.schema.json         report.json 형식
viewer/                              리포트 뷰어 (React 19 + Vite + Tailwind + Recharts + zod)
examples/rps/                        버그를 심어 둔 데모 프로그램
EVAL.md                              측정 방법과 결과
```

## 리포트 뷰어

```bash
npm run install:all
npm run dev            # http://localhost:5173
npm run check:samples  # 샘플 report.json이 플러그인 스키마를 통과하는지 확인
```

`.codebuddy/runs/<id>/report.json`을 끌어다 놓으면 다음을 볼 수 있습니다.
- 실행 타임라인: 병렬 구간, 에이전트별 모델·시간·토큰
- 역할별 모델: 지정값과 실제 실행값
- 재현 결과
- 판정 필터가 있는 지적사항 표
- 승인된 계획

파일은 브라우저 안에서만 읽고 어디에도 업로드하지 않습니다.

## 한계

- 사용량: 한 번 실행에 서브에이전트 5~9개가 돕니다. 구독 플랜이면 한도를 함께 씁니다.
- JS/TS 프로젝트로만 검증했습니다. 다른 언어는 프롬프트상 동작은 하지만 측정하지 않았습니다.
- 리뷰 단계는 버그 10개를 심은 diff에서 3회 모두 10/10을 찾았습니다. 다만 judge의 오탐 제거 효과는 확인되지 않았고 (기각 0건), 단일 세션 기준선과는 아직 비교하지 않았습니다 ([EVAL.md](EVAL.md)).
- 커밋, 푸시, PR 생성은 하지 않습니다.
