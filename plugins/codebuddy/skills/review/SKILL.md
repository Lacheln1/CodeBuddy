---
name: review
description: 현재 변경(diff)에 codebuddy 리뷰어들을 병렬로 돌리고 judge로 오탐을 걸러 리포트를 만든다. 구현은 하지 않는다. 사용자가 "/codebuddy:review", "codebuddy로 리뷰해줘", "PR 올리기 전에 에이전트 팀으로 검토해줘"라고 할 때 사용한다.
argument-hint: "[기준 브랜치·커밋, 기본 HEAD] [리뷰는 sonnet, 판정은 opus]"
---

# CodeBuddy 리뷰 (검증 단계 단독 실행)

`/codebuddy` 파이프라인의 6~7단계(리뷰어 병렬 실행 → 판정)만 실행한다. 이미 직접 고친 코드를 PR 전에 점검할 때 쓴다. **파일은 수정하지 않는다.**

요청 인자: $ARGUMENTS
(비어 있거나 `$ARGUMENTS`라는 글자 그대로라면, 이 스킬을 부른 사용자 메시지에서 인자를 찾는다.)

## 0. 인자 해석
- **기준:** 브랜치 이름이나 커밋(예: `main`, `origin/main`, `HEAD~3`). 없으면 `HEAD`, 즉 아직 커밋하지 않은 변경만 본다.
  - 브랜치를 받으면 `git merge-base <브랜치> HEAD`를 기준 커밋으로 쓴다.
- **모델 지정:** `codebuddy` 스킬의 0-2·0-3 규칙과 같다. 이 스킬에서 쓰는 역할은 `review`와 `judge`뿐이다. 지정이 없으면 Agent 호출에 `model`을 넣지 않는다 (세션 모델을 따름).

## 1. 준비
1. `git rev-parse --show-toplevel`로 루트를 찾는다. git 저장소가 아니면 이 스킬은 쓸 수 없다고 안내하고 멈춘다.
2. run id는 `date +%Y%m%d-%H%M%S-review`로 정한다. `.codebuddy/runs/<id>/reviews`를 만들고, `.codebuddy/current-run`에 id를 쓴다.
3. `.codebuddy/`가 `$(git rev-parse --git-path info/exclude)`에 없으면 추가한다.
4. 변경 범위를 남긴다.
   - `git diff <기준> > .codebuddy/runs/<id>/diff.patch`
   - `git ls-files --others --exclude-standard > .codebuddy/runs/<id>/new-files.txt`
5. diff와 새 파일이 모두 비어 있으면 "리뷰할 변경이 없습니다"라고 알리고, `.codebuddy/current-run`을 지운 뒤 멈춘다.

## 2. 리뷰어 선택과 병렬 실행
- `codebuddy` 스킬의 6-2 규칙으로 리뷰어를 고른다. 항상 `code-reviewer`·`security-auditor`, 나머지는 조건부.
- 고른 리뷰어를 **한 메시지에서 동시에** 호출한다 (`subagent_type: codebuddy:<리뷰어>`, `description: "리뷰: <리뷰어>"`). run 디렉터리 경로와 "PR 전 셀프 리뷰. 변경 의도는 diff와 커밋 메시지로 파악"이라는 요약을 넘긴다.
- 각 JSON을 `reviews/<agent>.json`에 저장한다. 파싱 실패는 한 번 다시 호출하고, 그래도 실패하면 `status: "failed"`로 기록한다.

## 3. 판정
- `codebuddy:judge`를 호출해 `judgement.json`을 저장한다.

## 4. 리포트
1. `report.json`을 쓴다 (`schemas/report.schema.json`, 이 스킬의 base directory 기준 `../../schemas/report.schema.json`).
   - `createdAt`은 run 시작 때 `date -u +%Y-%m-%dT%H:%M:%SZ`로 얻은 UTC 시각을 쓴다 (로컬 시각에 Z를 붙이지 않는다).
   - `mode: "review"`, `request: {source: "diff", raw: "<인자 원문>", type: "review", summary: "<기준> 대비 변경 리뷰"}`
   - `stages`: review·judge·report는 `done`, 나머지는 `skipped`
   - `plan`, `implementation`은 넣지 않는다. `fixLoop: {ran: false}`
2. `node "<이 스킬의 base directory>/../../scripts/finalize-report.mjs" .codebuddy/runs/<id> --close`를 실행한다. 스키마 위반은 고쳐서 다시 실행한다.
3. 사용자에게 알린다: confirmed 항목을 심각도 순으로 (파일:라인, 내용, 제안), rejected 건수와 대표 사유, 리포트 경로.
4. 고쳐 달라는 요청이 오면 그때 고친다. 이 스킬은 스스로 고치지 않는다.
