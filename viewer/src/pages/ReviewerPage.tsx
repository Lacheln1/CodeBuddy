import { Link, Navigate, useParams } from "react-router-dom";
import { Card } from "../components/common/Card";
import { useReport } from "../context/ReportContext";
import { REVIEWER_META } from "../utils/agents";
import { formatDuration, formatModel, getSeverityBadgeClass } from "../utils/formatters";

export const ReviewerPage = () => {
  const { agent } = useParams<{ agent: string }>();
  const { loaded } = useReport();
  if (!loaded) return <Navigate to="/" replace />;

  const review = loaded.report.reviews.find((item) => item.agent === agent);
  if (!review) {
    return (
      <Card>
        <p className="text-text-secondary">이 리포트에는 {agent} 결과가 없습니다.</p>
        <Link to="/report" className="text-accent underline text-sm">
          리포트로 돌아가기
        </Link>
      </Card>
    );
  }

  const meta = REVIEWER_META[review.agent];
  // 원래 지적이 판정에서 어떻게 됐는지 파일·라인으로 찾아 붙인다.
  const verdictOf = (file: string, line?: number) =>
    loaded.report.findings.find(
      (finding) => finding.agents.includes(review.agent) && finding.file === file && finding.line === line,
    );

  return (
    <div className="flex flex-col gap-6">
      <Link to="/report" className="text-sm text-text-muted hover:text-text-primary">
        ← 리포트
      </Link>
      <div className="flex items-center gap-3">
        <span className="text-3xl">{meta.icon}</span>
        <div>
          <h1 className="text-2xl font-bold">{meta.label}</h1>
          <p className="text-xs text-text-muted">
            점수 {review.score} · 모델 {formatModel(review.model)} · {formatDuration(review.durationMs)}
            {review.status === "failed" ? " · 실행 실패" : ""}
          </p>
        </div>
      </div>

      <Card className="hover:border-border">
        <p className="text-text-secondary">{review.summary}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4 text-sm">
          <div>
            <h3 className="font-semibold mb-2 text-success">좋은 점</h3>
            <ul className="list-disc pl-5 space-y-1 text-text-secondary">
              {(review.strengths ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold mb-2 text-warning">개선 제안</h3>
            <ul className="list-disc pl-5 space-y-1 text-text-secondary">
              {(review.improvements ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <Card className="hover:border-border">
        <h3 className="text-lg font-semibold mb-4">원본 지적 {review.issues.length}건</h3>
        <ul className="flex flex-col gap-4">
          {review.issues.map((issue, index) => {
            const finding = verdictOf(issue.file, issue.line);
            return (
              <li key={index} className="border-b border-border/50 pb-4">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className={`px-2 py-0.5 rounded text-xs border ${getSeverityBadgeClass(issue.severity)}`}>
                    {issue.severity.toUpperCase()}
                  </span>
                  <span className="font-mono text-xs">
                    {issue.file}
                    {issue.line ? `:${issue.line}` : ""}
                  </span>
                  {finding && (
                    <span className={`text-xs ${finding.verdict === "confirmed" ? "text-accent" : "text-text-muted"}`}>
                      {finding.id} · {finding.verdict === "confirmed" ? "확인됨" : "기각"}
                    </span>
                  )}
                </div>
                <p className="text-sm">{issue.message}</p>
                {issue.suggestion && <p className="text-xs text-text-muted mt-1">→ {issue.suggestion}</p>}
                {issue.codeSnippet && (
                  <pre className="mt-2 text-xs bg-bg-primary rounded p-2 overflow-x-auto">{issue.codeSnippet}</pre>
                )}
              </li>
            );
          })}
          {review.issues.length === 0 && <li className="text-text-muted text-sm">지적 없음</li>}
        </ul>
      </Card>
    </div>
  );
};
