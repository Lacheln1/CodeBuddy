import type { ReviewerName, StageName } from "../types/report";

export type Role = "explore" | "plan" | "implement" | "review" | "judge";

/** 역할별 색. dataviz 검증기로 어두운 표면(#171717) 기준 CVD·대비 검사를 통과한 순서 고정 팔레트. */
export const ROLE_COLORS: Record<Role, string> = {
  explore: "#338ced",
  plan: "#e76624",
  implement: "#00a888",
  review: "#d28e05",
  judge: "#e24d8b",
};

export const ROLE_LABELS: Record<Role, string> = {
  explore: "탐색",
  plan: "계획",
  implement: "구현",
  review: "리뷰",
  judge: "판정",
};

export const ROLE_ORDER: Role[] = ["explore", "plan", "implement", "review", "judge"];

export const REVIEWER_META: Record<ReviewerName, { label: string; icon: string }> = {
  "code-reviewer": { label: "Code Reviewer", icon: "🔍" },
  "security-auditor": { label: "Security Auditor", icon: "🔒" },
  "performance-analyzer": { label: "Performance", icon: "⚡" },
  "test-reviewer": { label: "Test Reviewer", icon: "🧪" },
  "doc-writer": { label: "Doc Writer", icon: "📝" },
};

export const STAGE_LABELS: Record<StageName, string> = {
  explore: "탐색",
  plan: "계획",
  approval: "승인",
  implement: "구현",
  review: "리뷰",
  judge: "판정",
  fix: "수정 루프",
  report: "리포트",
};

/** 서브에이전트 이름으로 역할을 정한다. 모르는 이름은 null. */
export const roleOf = (agent: string): Role | null => {
  if (agent === "explorer") return "explore";
  if (agent === "planner") return "plan";
  if (agent === "implementer") return "implement";
  if (agent === "judge") return "judge";
  if (agent in REVIEWER_META) return "review";
  return null;
};
