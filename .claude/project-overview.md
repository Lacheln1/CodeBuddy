# CodeBuddy - Claude Code 에이전트 팀 플러그인

## 목표
신입이 실무에서 Claude Code에 설치해, 작업 하나를 탐색→계획→사람 승인→구현→병렬 리뷰→판정까지 서브에이전트 팀으로 처리하게 하는 플러그인. "AI 에이전트 오케스트레이션 설계·활용 능력"을 증명하는 것이 핵심.

## 구성
- plugins/codebuddy/: 플러그인 본체 (agents 9개, skills 2개, hooks, scripts, schemas)
- viewer/: report.json 로컬 뷰어 (React + Vite + Tailwind + Recharts + zod)
- examples/rps/: 버그를 심은 데모
- EVAL.md: 측정 방법·결과

## 원칙
- 오케스트레이션은 스킬(메인 스레드). 서브에이전트는 다른 서브에이전트를 부를 수 없다.
- 모든 에이전트는 model: inherit. 역할별 모델은 실행 시 지정으로만 덮어쓴다.
- 시간·토큰·모델은 훅 기록으로만 채운다 (LLM이 적은 값 불신).
- 백엔드에서 LLM을 호출하지 않는다 (Anthropic API 사용 안 함).
- report.schema.json(플러그인)과 viewer/src/types/report.ts(zod)는 함께 고치고 `npm run check:samples`로 확인.
