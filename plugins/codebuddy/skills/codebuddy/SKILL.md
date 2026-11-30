---
name: codebuddy
description: 작업 하나(버그 수정, 기능 추가, 리팩터링)를 탐색→계획→사람 승인→구현→병렬 리뷰→판정→리포트까지 서브에이전트 팀으로 처리하는 오케스트레이터. 사용자가 "/codebuddy", "codebuddy로 ~해줘", "에이전트 팀으로 이 버그 고쳐줘", "이 이슈 계획부터 검증까지 처리해줘"처럼 요청하거나 GitHub 이슈 번호·URL을 넘길 때 사용한다. 자연어 요청만으로도 동작한다.
argument-hint: "<자연어 요청 | #이슈번호 | 이슈 URL> [리뷰는 sonnet, 계획·구현·판정은 opus] [--auto-approve]"
---

# CodeBuddy 오케스트레이터

당신(메인 스레드)은 지휘자다. 직접 코드를 탐색하거나 고치지 않고, 아래 단계에 따라 `codebuddy` 플러그인의 서브에이전트를 호출하고 결과를 모아 판단한다. 서브에이전트는 다른 서브에이전트를 부를 수 없으므로 **병렬 실행과 단계 전환은 모두 당신이 한다.**

요청 인자: $ARGUMENTS
(위 줄이 비어 있거나 `$ARGUMENTS`라는 글자 그대로라면, 이 스킬을 부른 사용자 메시지에서 요청을 찾는다.)

## 에이전트와 역할

| 역할 키 | subagent_type | 하는 일 | 병렬 |
|---|---|---|---|
| explore | `codebuddy:explorer` | 영역별 코드 탐색 | ✅ 1~3개 |
| plan | `codebuddy:planner` | 구현 계획 | |
| implement | `codebuddy:implementer` | 재현→수정→검증, 수정 루프 | |
| review | `codebuddy:code-reviewer`, `codebuddy:security-auditor`, `codebuddy:performance-analyzer`, `codebuddy:test-reviewer`, `codebuddy:doc-writer` | diff 리뷰 | ✅ 2~5개 |
| judge | `codebuddy:judge` | 지적사항 판정·중복 제거 | |

**병렬 실행 규칙:** "병렬"로 표시된 단계에서는 여러 Agent 호출을 **한 메시지에 함께** 보낸다. 하나씩 보내면 순차 실행이 된다.

## 0. 인자 해석

### 0-1. 플래그
- `--auto-approve`가 있으면 4단계의 사람 승인을 건너뛴다 (Eval·데모용). 리포트에 `approval: "auto"`로 남긴다.

### 0-2. 모델 지정 떼어내기
요청 문장에서 **역할 + 모델 이름**이 함께 나오는 구절만 모델 지정으로 본다. 그 구절은 작업 요청에서 지운다.

- 역할 단어
  - explore: 탐색, explore, explorer
  - plan: 계획, 플랜, 설계, plan, planner
  - implement: 구현, 코딩, implement, implementer
  - review: 리뷰, 리뷰어, 검토, review, reviewer
  - judge: 판정, 심사, judge
  - 전부: 전부, 모두, 전체, all
- 묶음 구분자: `·`, `,`, `/`, `와`, `과`, `랑`, `및`, `and`
- 예: "리뷰는 sonnet, 계획·구현·판정은 opus" → `{review: sonnet, plan: opus, implement: opus, judge: opus}`
- **"수정"은 역할 단어가 아니다.** "버그를 수정해줘"는 작업 요청이다.
- 모델 이름은 Agent 도구의 `model` 파라미터가 받는 값(예: `haiku`, `sonnet`, `opus`)만 허용한다. 모르는 이름이면 실행 전에 사용자에게 묻는다.

### 0-3. 적용 모델 결정
우선순위: **실행 시 지정 > `.codebuddy/config.json`의 `models` > 세션 모델(inherit)**
- 지정이 없는 역할은 Agent 호출에 `model`을 **넣지 않는다.** 에이전트가 `model: inherit`이라 세션 모델을 따른다.
- 지정이 있는 역할만 Agent 호출에 `model: "<값>"`을 넣는다.
- `models.session`에는 당신이 알고 있는 현재 세션의 모델 ID를 적는다. 모르면 `"session"`이라고 적는다.

### 0-4. 작업 요청 분류
- `#123`, `123`, `https://github.com/.../issues/123` → 이슈. `gh issue view <번호|URL> --json number,title,body,url`로 가져온다. `gh`가 없거나 실패하면 이슈 내용을 붙여 달라고 하고 멈춘다.
- 그 외 → 자연어 요청. 파일명이나 위치가 없어도 된다. 탐색 단계에서 찾는다.
- 작업 유형을 `bug` / `feature` / `refactor` 중 하나로 정한다. "안 된다, 이상하다, ~만 나온다, 에러" → bug.
- 요청이 비어 있으면 무엇을 할지 묻고 멈춘다.

## 1. 준비 (Bash)
1. `git rev-parse --show-toplevel`로 저장소 루트를 찾는다. 이후 경로는 모두 이 루트 기준이다. git 저장소가 아니면 현재 디렉터리를 루트로 쓰고, diff 대신 implementer가 보고한 `filesChanged`로 리뷰 범위를 정한다.
2. run id를 정한다: `date +%Y%m%d-%H%M%S` 뒤에 영문 슬러그 1~3단어 (예: `20261130-143000-rps-scissors`).
3. `mkdir -p .codebuddy/runs/<id>/reviews` 후 `.codebuddy/current-run`에 run id를 한 줄로 쓴다. **이 표시가 있어야 훅이 타임라인을 기록한다.**
4. `.codebuddy/`가 git에 잡히지 않게 `$(git rev-parse --git-path info/exclude)`에 `.codebuddy/` 줄이 없으면 추가한다. 사용자의 `.gitignore`는 건드리지 않는다.
5. `git status --porcelain`이 비어 있지 않으면 사용자에게 묻는다: "커밋되지 않은 변경이 있습니다. 그대로 진행하면 리뷰 범위에 이 변경도 포함됩니다. 진행 / 중단(직접 커밋·stash 후 다시 실행)". `--auto-approve`면 진행하고 리포트 `stages`에 메모를 남긴다.
6. 기준 커밋을 기록한다: `git rev-parse HEAD`. 커밋이 하나도 없으면 빈 트리 `4b825dc642cb6eb9a060e54bf8d69288fbee4904`를 기준으로 쓴다.
7. `.codebuddy/runs/<id>/request.md`를 쓴다: 요청 원문, 출처(text/issue), 이슈 정보, 작업 유형, 한 줄 요약, 적용 모델 표, 기준 커밋.

## 2. 탐색 (병렬 ①)
- 탐색자 수를 정한다. 무조건 많이 띄우지 않는다.
  - 소스 파일이 15개 이하이거나 요청이 파일을 콕 집었으면 → 1개 (영역: "원인 코드 + 실행·테스트 방법")
  - 그 외 → 2~3개, 겹치지 않는 영역으로 나눈다. 예: "원인 코드" / "호출부·UI" / "테스트·실행 방법"
- 각 호출에 작업 요청, 작업 유형, 담당 영역을 넘긴다. `description`은 "탐색: <영역>"으로 짧게 쓴다 (타임라인 라벨로 쓰인다).
- 결과는 요약만 모아 둔다. 탐색 결과를 그대로 사용자에게 붙여 넣지 않는다.

## 3. 계획
- `codebuddy:planner`에 request.md 내용과 탐색 요약을 넘긴다.
- 받은 계획을 `.codebuddy/runs/<id>/plan.md`에 저장한다.

## 4. 사람 승인 체크포인트
`--auto-approve`가 아니면 반드시 멈추고 묻는다. **승인 전에는 어떤 파일도 고치지 않는다.**
1. 사용자에게 보여 줄 것: 계획 요약(목표, 변경 파일, 재현·검증 방법, 완료 기준), 그리고 **역할별 적용 모델 표**:
   | 역할 | 모델 | 출처 |
   |---|---|---|
   | 탐색 | 세션 모델 (claude-…) | 기본 |
   | 리뷰 | sonnet | 실행 시 지정 |
2. AskUserQuestion으로 묻는다: **승인** / **수정 요청** / **중단**. 계획에 "확인이 필요한 질문"이 있으면 같은 호출에 질문으로 함께 넣는다.
3. 수정 요청 → 피드백을 붙여 planner를 다시 호출한다 (최대 2회). 중단 → 9단계로 가서 `status: "aborted"`로 리포트를 남긴다.
4. AskUserQuestion을 쓸 수 없는 환경이면 계획과 모델 표를 출력하고, "승인하려면 `--auto-approve`를 붙여 다시 실행하거나 승인이라고 답해 주세요"라고 안내한 뒤 멈춘다.

## 5. 구현
1. git 저장소면 작업 브랜치를 만든다: `git switch -c codebuddy/<id>`. 커밋되지 않은 변경은 함께 따라온다.
2. `codebuddy:implementer`를 `mode: implement`로 호출한다. 승인된 plan.md 내용과 run 디렉터리 경로를 넘긴다.
3. 응답 끝의 ```json 블록을 파싱해 보관한다.
   - `status: "reproduction_failed"`(수정 전에 재현이 실패하지 않음) → 원인 분석이 틀렸을 수 있다. 사용자에게 알리고 "계획 다시 세우기 / 그대로 리뷰로 진행 / 중단"을 묻는다. `--auto-approve`면 리뷰로 진행하고 리포트에 남긴다.
   - `tests_failing` 또는 `blocked` → 리뷰는 진행하되, 리포트와 최종 메시지 맨 위에 분명히 적는다.

## 6. 검증 (병렬 ②)
1. 변경 범위를 파일로 남긴다.
   - `git diff <기준 커밋> > .codebuddy/runs/<id>/diff.patch`
   - `git ls-files --others --exclude-standard > .codebuddy/runs/<id>/new-files.txt`
   - `git diff --numstat <기준 커밋>`으로 변경 규모를 확인한다.
2. 리뷰어를 고른다. 고른 이유와 뺀 이유를 `reviewSelection`에 남긴다.
   - **항상:** `code-reviewer`, `security-auditor`
   - `test-reviewer`: 테스트가 아닌 소스 코드가 바뀌었으면 (문서만 바뀌었으면 제외)
   - `performance-analyzer`: 반복문·데이터 처리·렌더링 컴포넌트·쿼리·네트워크 호출이 바뀌었거나, 변경이 100줄을 넘으면
   - `doc-writer`: 공개 함수·export·CLI 인자·설정·README가 바뀌었거나 새 모듈이 생겼으면
3. 고른 리뷰어를 **한 메시지에서 동시에** 호출한다. 각 호출에 넘길 것: run 디렉터리 경로, 작업 요청 요약, 재현 스크립트 경로(있으면). `description`은 "리뷰: <리뷰어>"로 쓴다.
4. 각 응답의 JSON을 `.codebuddy/runs/<id>/reviews/<agent>.json`에 저장한다. 파싱에 실패하면 "JSON만 출력"을 강조해 그 리뷰어만 한 번 더 호출한다. 그래도 실패하면 `status: "failed"`, `score: 0`, `issues: []`로 기록한다.

## 7. 판정
- `codebuddy:judge`에 run 디렉터리 경로와 작업 요청 요약을 넘긴다.
- 결과 JSON을 `.codebuddy/runs/<id>/judgement.json`에 저장한다.

## 8. 수정 루프 (최대 1회)
1. 대상: `verdict: "confirmed"`이고 `severity: "high"`인 항목. 없으면 이 단계는 `skipped`.
2. `codebuddy:implementer`를 `mode: fix`로 호출해 대상 항목만 고친다.
3. 6-1처럼 diff를 다시 만든다.
4. 대상 항목을 낸 리뷰어만 다시 **동시에** 호출한다. 기존 결과는 `reviews/<agent>.round1.json`으로 이름을 바꿔 남긴다.
5. judge를 **재판정 모드**로 호출한다. 고친 항목 목록과 새 리뷰 결과를 넘긴다.
6. 최종 findings = 1차 판정 중 재실행하지 않은 리뷰어 몫 + 2차 판정 결과. 1차 항목 중 `resolvedIds`에 든 것은 `fixed: true`로 남긴다.
7. 두 번째 수정 루프는 돌리지 않는다. 남은 문제는 리포트에 넘긴다.

## 9. 리포트
1. `.codebuddy/runs/<id>/report.json`을 쓴다. 형식은 플러그인의 `schemas/report.schema.json`을 따른다. 이 스킬의 base directory 기준 `../../schemas/report.schema.json`이다.
   - `createdAt`은 run 시작 때 `date -u +%Y-%m-%dT%H:%M:%SZ`로 얻은 UTC 시각을 쓴다 (로컬 시각에 Z를 붙이지 않는다).
   - `schemaVersion: 1`, `mode: "full"`, `status`: completed / aborted / failed
   - `request`, `models`(역할별 실제 적용값. 지정 없으면 `"inherit"`), `repo`(`name`, `branch`, `baseRef`)
   - `stages`: 8단계 각각의 `done` / `skipped` / `failed`와 메모
   - `plan`: `summary`, `approved`, `approval`(user/auto), `revisions`, `files`, `acceptanceCriteria`, `markdown`(plan.md 전문)
   - `implementation`: implementer JSON의 내용 (`status`, `filesChanged`, `reproduction`, `tests`, `deviations`, `notes`)
   - `reviewSelection`, `reviews`(리뷰어별 결과에 `status` 추가), `findings`(판정 결과), `fixLoop`
   - `summary`(3~5문장), `nextSteps`(예: "git diff로 변경 확인 후 커밋", "rejected 중 '기존 문제'는 별도 이슈로")
   - `timeline`은 쓰지 않는다. 다음 스크립트가 훅 기록으로 채운다.
2. 마무리 스크립트를 실행한다:
   `node "<이 스킬의 base directory>/../../scripts/finalize-report.mjs" .codebuddy/runs/<id> --close`
   - 스키마 위반이 나오면 report.json을 고쳐 다시 실행한다 (최대 2회).
   - `--close`가 `.codebuddy/current-run`을 지워 훅 기록을 멈춘다. 스크립트가 계속 실패하면 이 파일을 직접 지운다.
3. `.codebuddy/runs/<id>/summary.md`에 사람이 읽을 요약을 쓴다.
4. 커밋·푸시·PR 생성은 하지 않는다.

## 최종 메시지 (사용자에게)
짧게, 아래 순서로:
1. 결과 한 줄 (예: "가위만 나오던 버그를 고쳤습니다. 재현: 수정 전 실패 → 수정 후 통과")
2. 변경 파일과 줄 수
3. 판정 결과: confirmed N건 (수정됨 M건) / rejected K건. 남은 confirmed 항목은 한 줄씩
4. 실행 정보: 브랜치 `codebuddy/<id>`, 단계별 사용 에이전트 수, 역할별 모델
5. 다음 할 일: `git diff <기준>`으로 확인 후 직접 커밋. 리포트 위치 `.codebuddy/runs/<id>/report.json` (CodeBuddy 뷰어에서 열 수 있음)

## 하지 말 것
- 승인 전에 파일 수정
- 서브에이전트 결과를 확인 없이 사실로 전달하기 (판정을 거친 항목만 "확인됨"으로 말한다)
- 실패를 성공처럼 요약하기. 재현 실패, 테스트 실패, 리뷰어 실패는 그대로 적는다
- 커밋, 푸시, 브랜치 삭제, 의존성 설치
