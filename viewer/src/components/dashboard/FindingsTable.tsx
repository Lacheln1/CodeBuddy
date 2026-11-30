import { useState } from "react";
import { Card } from "../common/Card";
import type { Finding } from "../../types/report";
import { getSeverityBadgeClass } from "../../utils/formatters";
import { REVIEWER_META } from "../../utils/agents";

type Filter = "confirmed" | "rejected" | "all";

const FILTER_LABELS: Record<Filter, string> = { confirmed: "확인됨", rejected: "기각", all: "전체" };

export const FindingsTable = ({ findings }: { findings: Finding[] }) => {
  const [filter, setFilter] = useState<Filter>("confirmed");
  const visible = findings.filter((finding) => filter === "all" || finding.verdict === filter);
  const count = (value: Filter) =>
    value === "all" ? findings.length : findings.filter((finding) => finding.verdict === value).length;

  return (
    <Card>
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <h3 className="text-xl font-semibold">판정된 지적사항</h3>
        <div className="flex gap-1" role="tablist">
          {(Object.keys(FILTER_LABELS) as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={`px-3 py-1 rounded-md text-xs cursor-pointer ${
                filter === value ? "bg-accent/15 text-accent" : "text-text-secondary hover:bg-bg-tertiary"
              }`}
            >
              {FILTER_LABELS[value]} {count(value)}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-text-secondary">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">위치</th>
              <th className="pb-3 pr-4">심각도</th>
              <th className="pb-3 pr-4">리뷰어</th>
              <th className="pb-3 pr-4">내용</th>
              <th className="pb-3">판정 사유</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((finding) => (
              <tr key={finding.id} className="border-b border-border/50 align-top hover:bg-bg-tertiary">
                <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">
                  {finding.id}
                  {finding.fixed && <span className="ml-1 text-success">수정됨</span>}
                </td>
                <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">
                  {finding.file}
                  {finding.line ? `:${finding.line}` : ""}
                </td>
                <td className="py-3 pr-4">
                  <span className={`px-2 py-1 rounded text-xs border ${getSeverityBadgeClass(finding.severity)}`}>
                    {finding.severity.toUpperCase()}
                  </span>
                </td>
                <td className="py-3 pr-4 text-xs text-text-secondary whitespace-nowrap">
                  {finding.agents.map((agent) => (
                    <span key={agent} title={REVIEWER_META[agent].label} className="mr-1">
                      {REVIEWER_META[agent].icon}
                    </span>
                  ))}
                </td>
                <td className="py-3 pr-4">
                  <div>{finding.message}</div>
                  {finding.suggestion && <div className="text-xs text-text-muted mt-1">→ {finding.suggestion}</div>}
                </td>
                <td className="py-3 text-xs text-text-secondary">{finding.reason}</td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-text-muted">
                  해당하는 지적사항이 없습니다
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
