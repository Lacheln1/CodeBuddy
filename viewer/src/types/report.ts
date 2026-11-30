import { z } from "zod";

// plugins/codebuddy/schemas/report.schema.json 과 같은 형태를 zod로 정의한다.
// 스키마를 바꾸면 두 곳을 함께 고치고 `npm run check:samples`(루트)로 샘플을 검증한다.

export const REVIEWER_NAMES = [
  "code-reviewer",
  "security-auditor",
  "performance-analyzer",
  "test-reviewer",
  "doc-writer",
] as const;

const reviewerName = z.enum(REVIEWER_NAMES);
const severity = z.enum(["high", "medium", "low"]);
const category = z.enum([
  "correctness",
  "naming",
  "complexity",
  "duplication",
  "comment",
  "typescript",
  "consistency",
  "security",
  "performance",
  "testing",
  "documentation",
]);

const issue = z.object({
  file: z.string(),
  line: z.number().int().min(0).optional(),
  severity,
  category,
  message: z.string(),
  suggestion: z.string().optional(),
  codeSnippet: z.string().optional(),
});

const stageName = z.enum(["explore", "plan", "approval", "implement", "review", "judge", "fix", "report"]);

export const reportSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string(),
  mode: z.enum(["full", "review"]),
  status: z.enum(["completed", "aborted", "failed"]),
  createdAt: z.string(),
  completedAt: z.string().optional(),
  repo: z
    .object({ name: z.string().optional(), branch: z.string().optional(), baseRef: z.string().optional() })
    .optional(),
  request: z.object({
    source: z.enum(["text", "issue", "diff"]),
    raw: z.string(),
    type: z.enum(["bug", "feature", "refactor", "review"]),
    summary: z.string(),
    issue: z
      .object({ number: z.number().int().optional(), url: z.string().optional(), title: z.string().optional() })
      .optional(),
  }),
  models: z.object({
    session: z.string(),
    explore: z.string().optional(),
    plan: z.string().optional(),
    implement: z.string().optional(),
    review: z.string().optional(),
    judge: z.string().optional(),
  }),
  stages: z.array(z.object({ name: stageName, status: z.enum(["done", "skipped", "failed"]), note: z.string().optional() })),
  plan: z
    .object({
      summary: z.string(),
      approved: z.boolean(),
      approval: z.enum(["user", "auto"]).optional(),
      revisions: z.number().int().min(0).optional(),
      files: z.array(z.string()).optional(),
      acceptanceCriteria: z.array(z.string()).optional(),
      markdown: z.string().optional(),
    })
    .optional(),
  implementation: z
    .object({
      status: z.enum(["done", "reproduction_failed", "tests_failing", "blocked"]).optional(),
      filesChanged: z
        .array(z.object({ path: z.string(), additions: z.number().int().min(0).optional(), deletions: z.number().int().min(0).optional() }))
        .optional(),
      reproduction: z
        .object({
          command: z.string().optional(),
          beforeFix: z.enum(["fail", "pass", "n/a"]).optional(),
          afterFix: z.enum(["fail", "pass", "n/a"]).optional(),
          output: z.string().optional(),
        })
        .optional(),
      tests: z
        .object({
          command: z.string().optional(),
          status: z.enum(["pass", "fail", "none"]).optional(),
          passed: z.number().int().min(0).optional(),
          failed: z.number().int().min(0).optional(),
        })
        .optional(),
      deviations: z.array(z.string()).optional(),
      notes: z.string().optional(),
    })
    .optional(),
  reviewSelection: z
    .object({
      selected: z.array(reviewerName).optional(),
      skipped: z.array(z.object({ agent: reviewerName, reason: z.string() })).optional(),
    })
    .optional(),
  reviews: z.array(
    z.object({
      agent: reviewerName,
      status: z.enum(["ok", "failed"]),
      score: z.number().min(0).max(100),
      analyzedFiles: z.number().int().min(0).optional(),
      issues: z.array(issue),
      summary: z.string(),
      strengths: z.array(z.string()).optional(),
      improvements: z.array(z.string()).optional(),
      model: z.string().optional(),
      durationMs: z.number().min(0).optional(),
    }),
  ),
  findings: z.array(
    z.object({
      id: z.string(),
      agents: z.array(reviewerName),
      file: z.string(),
      line: z.number().int().min(0).optional(),
      severity,
      category,
      message: z.string(),
      suggestion: z.string().optional(),
      verdict: z.enum(["confirmed", "rejected"]),
      reason: z.string(),
      fixed: z.boolean().optional(),
    }),
  ),
  fixLoop: z.object({ ran: z.boolean(), fixedIds: z.array(z.string()).optional(), note: z.string().optional() }).optional(),
  timeline: z
    .array(
      z.object({
        agent: z.string(),
        label: z.string().optional(),
        model: z.string().optional(),
        requestedModel: z.string().optional(),
        startedAt: z.string(),
        endedAt: z.string().optional(),
        durationMs: z.number().min(0).optional(),
        tokens: z.number().min(0).optional(),
        toolUses: z.number().min(0).optional(),
      }),
    )
    .optional(),
  summary: z.string(),
  nextSteps: z.array(z.string()).optional(),
});

export type Report = z.infer<typeof reportSchema>;
export type ReviewerName = (typeof REVIEWER_NAMES)[number];
export type Severity = z.infer<typeof severity>;
export type Finding = Report["findings"][number];
export type Review = Report["reviews"][number];
export type TimelineEntry = NonNullable<Report["timeline"]>[number];
export type StageName = z.infer<typeof stageName>;

/** JSON 문자열을 검증해 Report 또는 사람이 읽을 오류 목록을 돌려준다. */
export const parseReport = (text: string): { ok: true; report: Report } | { ok: false; errors: string[] } => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return { ok: false, errors: [`JSON 파싱 실패: ${(error as Error).message}`] };
  }
  const result = reportSchema.safeParse(json);
  if (result.success) return { ok: true, report: result.data };
  return {
    ok: false,
    errors: result.error.issues.slice(0, 20).map((item) => `${item.path.join(".") || "$"}: ${item.message}`),
  };
};
