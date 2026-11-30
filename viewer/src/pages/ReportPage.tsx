import { Link, Navigate } from "react-router-dom";
import { Card } from "../components/common/Card";
import { ScoreCard } from "../components/dashboard/ScoreCard";
import { ChartSection } from "../components/dashboard/ChartSection";
import { FindingsTable } from "../components/dashboard/FindingsTable";
import { StageStepper } from "../components/dashboard/StageStepper";
import { Timeline } from "../components/dashboard/Timeline";
import { useReport } from "../context/ReportContext";
import type { Report } from "../types/report";
import { REVIEWER_META, ROLE_LABELS, ROLE_ORDER } from "../utils/agents";
import { formatDate, formatDuration, formatModel, formatTokens } from "../utils/formatters";

const STATUS_BADGE: Record<Report["status"], string> = {
  completed: "border-success text-success",
  aborted: "border-warning text-warning",
  failed: "border-error text-error",
};

const STATUS_TEXT: Record<Report["status"], string> = { completed: "완료", aborted: "중단", failed: "실패" };

const TYPE_TEXT: Record<Report["request"]["type"], string> = {
  bug: "버그",
  feature: "기능",
  refactor: "리팩터",
  review: "리뷰",
};

const ReproBadge = ({ value }: { value?: "fail" | "pass" | "n/a" }) => {
  if (!value || value === "n/a") return <span className="text-text-muted">—</span>;
  return value === "pass" ? <span className="text-success">통과</span> : <span className="text-error">실패</span>;
};

const Metric = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Card className="hover:border-border">
    <div className="text-xs text-text-muted mb-1">{label}</div>
    <div className="text-lg font-semibold">{children}</div>
  </Card>
);

export const ReportPage = () => {
  const { loaded } = useReport();
  if (!loaded) return <Navigate to="/" replace />;
  const { report } = loaded;

  const timeline = report.timeline ?? [];
  const totalTokens = timeline.reduce((sum, entry) => sum + (entry.tokens ?? 0), 0);
  const wallClock =
    timeline.length > 0
      ? Math.max(...timeline.map((entry) => Date.parse(entry.endedAt ?? entry.startedAt))) -
        Math.min(...timeline.map((entry) => Date.parse(entry.startedAt)))
      : undefined;
  const confirmed = report.findings.filter((finding) => finding.verdict === "confirmed");
  const fixedCount = confirmed.filter((finding) => finding.fixed).length;
  const implementation = report.implementation;
  const filesChanged = implementation?.filesChanged ?? [];
  const lines = filesChanged.reduce(
    (sum, file) => ({ add: sum.add + (file.additions ?? 0), del: sum.del + (file.deletions ?? 0) }),
    { add: 0, del: 0 },
  );

  const verdictData = report.reviews.map((review) => ({
    name: REVIEWER_META[review.agent].label,
    confirmed: report.findings.filter((f) => f.verdict === "confirmed" && f.agents.includes(review.agent)).length,
    rejected: report.findings.filter((f) => f.verdict === "rejected" && f.agents.includes(review.agent)).length,
  }));

  /** 역할별로 실제 실행된 모델 (타임라인 기준). 지정값과 다르면 함께 보여 준다. */
  const modelRows = ROLE_ORDER.map((role) => {
    const requested = report.models[role] ?? "inherit";
    const used = [
      ...new Set(
        timeline
          .filter((entry) => {
            if (role === "review") return entry.agent in REVIEWER_META;
            return entry.agent === { explore: "explorer", plan: "planner", implement: "implementer", judge: "judge" }[role];
          })
          .map((entry) => formatModel(entry.model)),
      ),
    ];
    return { role, requested, used };
  }).filter((row) => row.used.length > 0 || row.requested !== "inherit");

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`rounded-full border px-3 py-0.5 text-xs ${STATUS_BADGE[report.status]}`}>
            {STATUS_TEXT[report.status]}
          </span>
          <span className="rounded-full border border-border px-3 py-0.5 text-xs text-text-secondary">
            {TYPE_TEXT[report.request.type]}
          </span>
          <span className="text-xs text-text-muted">
            {report.id} · {formatDate(report.createdAt)}
            {report.repo?.branch ? ` · 브랜치 ${report.repo.branch}` : ""}
          </span>
        </div>
        <h1 className="text-2xl font-bold">{report.request.summary}</h1>
        <p className="text-sm text-text-secondary">
          요청: <span className="text-text-primary">“{report.request.raw}”</span>
          {report.request.issue?.url && (
            <>
              {" "}
              ·{" "}
              <a href={report.request.issue.url} className="text-accent underline" target="_blank" rel="noreferrer">
                이슈 #{report.request.issue.number}
              </a>
            </>
          )}
        </p>
        <StageStepper stages={report.stages} />
      </section>

      <Card className="hover:border-border">
        <h3 className="text-lg font-semibold mb-2">요약</h3>
        <p className="text-text-secondary whitespace-pre-wrap">{report.summary}</p>
        {report.nextSteps && report.nextSteps.length > 0 && (
          <ul className="mt-3 text-sm text-text-secondary list-disc pl-5 space-y-1">
            {report.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {report.mode === "full" && (
          <>
            <Metric label="재현 (수정 전 → 후)">
              <ReproBadge value={implementation?.reproduction?.beforeFix} /> →{" "}
              <ReproBadge value={implementation?.reproduction?.afterFix} />
            </Metric>
            <Metric label="변경">
              {filesChanged.length}개 파일 <span className="text-success text-sm">+{lines.add}</span>{" "}
              <span className="text-error text-sm">−{lines.del}</span>
            </Metric>
          </>
        )}
        <Metric label="확인된 지적 (수정됨)">
          {confirmed.length}건 <span className="text-sm text-success">({fixedCount})</span>
        </Metric>
        <Metric label="judge가 기각">{report.findings.length - confirmed.length}건</Metric>
        <Metric label="소요 · 토큰">
          {formatDuration(wallClock)} <span className="text-sm text-text-secondary">· {formatTokens(totalTokens || undefined)}</span>
        </Metric>
      </div>

      <Timeline entries={timeline} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="hover:border-border">
          <h3 className="text-lg font-semibold mb-3">역할별 모델</h3>
          <p className="text-xs text-text-muted mb-3">세션 모델: {formatModel(report.models.session)}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-text-secondary border-b border-border">
                <th className="py-2 pr-3">역할</th>
                <th className="py-2 pr-3">지정</th>
                <th className="py-2">실제 실행</th>
              </tr>
            </thead>
            <tbody>
              {modelRows.map((row) => (
                <tr key={row.role} className="border-b border-border/50">
                  <td className="py-2 pr-3">{ROLE_LABELS[row.role]}</td>
                  <td className="py-2 pr-3 text-text-secondary">{row.requested === "inherit" ? "세션 모델" : row.requested}</td>
                  <td className="py-2 font-mono text-xs">{row.used.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {report.mode === "full" && implementation && (
          <Card className="hover:border-border">
            <h3 className="text-lg font-semibold mb-3">구현 결과</h3>
            <ul className="text-sm space-y-1 mb-3">
              {filesChanged.map((file) => (
                <li key={file.path} className="font-mono text-xs">
                  {file.path} <span className="text-success">+{file.additions ?? 0}</span>{" "}
                  <span className="text-error">−{file.deletions ?? 0}</span>
                </li>
              ))}
            </ul>
            {implementation.reproduction?.command && (
              <p className="text-xs text-text-secondary">
                재현: <code>{implementation.reproduction.command}</code>
              </p>
            )}
            {implementation.reproduction?.output && (
              <pre className="mt-2 text-xs bg-bg-primary rounded p-3 whitespace-pre-wrap text-text-secondary">
                {implementation.reproduction.output}
              </pre>
            )}
            {implementation.tests && (
              <p className="text-xs text-text-secondary mt-2">
                테스트: {implementation.tests.status === "none" ? "테스트 도구 없음" : implementation.tests.status}
                {implementation.tests.command ? ` (${implementation.tests.command})` : ""}
              </p>
            )}
            {implementation.deviations && implementation.deviations.length > 0 && (
              <ul className="text-xs text-warning mt-2 list-disc pl-5">
                {implementation.deviations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {report.reviews.map((review) => (
          <Link key={review.agent} to={`/report/reviewer/${review.agent}`}>
            <ScoreCard
              label={REVIEWER_META[review.agent].label}
              icon={REVIEWER_META[review.agent].icon}
              score={review.status === "ok" ? review.score : 0}
            />
          </Link>
        ))}
      </div>
      {report.reviewSelection?.skipped && report.reviewSelection.skipped.length > 0 && (
        <p className="text-xs text-text-muted -mt-2">
          실행하지 않은 리뷰어:{" "}
          {report.reviewSelection.skipped.map((item) => `${REVIEWER_META[item.agent].label} (${item.reason})`).join(" · ")}
        </p>
      )}

      {verdictData.length > 0 && <ChartSection data={verdictData} />}

      <FindingsTable findings={report.findings} />

      {report.plan?.markdown && (
        <Card className="hover:border-border">
          <details>
            <summary className="cursor-pointer text-lg font-semibold">
              승인된 계획 {report.plan.approval === "auto" ? "(자동 승인)" : ""}
            </summary>
            <pre className="mt-4 text-sm whitespace-pre-wrap text-text-secondary font-sans">{report.plan.markdown}</pre>
          </details>
        </Card>
      )}
    </div>
  );
};
