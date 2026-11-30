import { useState } from "react";
import { Card } from "../common/Card";
import type { TimelineEntry } from "../../types/report";
import { ROLE_COLORS, ROLE_LABELS, ROLE_ORDER, roleOf } from "../../utils/agents";
import { formatDuration, formatModel, formatTokens } from "../../utils/formatters";

interface TimelineProps {
  entries: TimelineEntry[];
}

interface Row extends TimelineEntry {
  start: number;
  end: number;
}

/**
 * 서브에이전트 실행을 시간축 위 막대로 보여 준다. 막대가 겹치면 병렬로 실행된 것이다.
 * 데이터는 훅이 남긴 events.jsonl에서 finalize-report.mjs가 만든 값이라 LLM이 적은 숫자가 아니다.
 */
export const Timeline = ({ entries }: TimelineProps) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  if (entries.length === 0) {
    return (
      <Card>
        <h3 className="text-xl font-semibold mb-2">실행 타임라인</h3>
        <p className="text-text-muted text-sm">훅 기록이 없어 타임라인이 비어 있습니다.</p>
      </Card>
    );
  }

  const rows: Row[] = entries.map((entry) => {
    const start = Date.parse(entry.startedAt);
    const end = entry.endedAt ? Date.parse(entry.endedAt) : start + (entry.durationMs ?? 0);
    return { ...entry, start, end };
  });
  const origin = Math.min(...rows.map((row) => row.start));
  const total = Math.max(...rows.map((row) => row.end)) - origin || 1;
  const rolesPresent = ROLE_ORDER.filter((role) => rows.some((row) => roleOf(row.agent) === role));
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <Card>
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <div>
          <h3 className="text-xl font-semibold">실행 타임라인</h3>
          <p className="text-xs text-text-muted mt-1">막대가 겹치는 구간이 병렬 실행입니다.</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-text-secondary" aria-label="범례">
          {rolesPresent.map((role) => (
            <span key={role} className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: ROLE_COLORS[role] }} />
              {ROLE_LABELS[role]}
            </span>
          ))}
        </div>
      </div>

      <div className="relative">
        {rows.map((row, index) => {
          const role = roleOf(row.agent);
          const left = ((row.start - origin) / total) * 100;
          const width = Math.max(((row.end - row.start) / total) * 100, 0.8);
          return (
            <div
              key={`${row.agent}-${index}`}
              className="flex items-center gap-3 py-[3px]"
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="w-44 shrink-0 truncate text-xs text-text-secondary" title={row.label ?? row.agent}>
                {row.label ?? row.agent}
              </div>
              <div className="relative flex-1 h-5">
                {/* 막대 위치와 색은 데이터로 정해지므로 style로만 표현할 수 있다 */}
                <div
                  className={`absolute top-0 h-full rounded transition-opacity ${hovered !== null && hovered !== index ? "opacity-40" : ""}`}
                  style={{ left: `${left}%`, width: `${width}%`, backgroundColor: role ? ROLE_COLORS[role] : "#737373" }}
                />
                {hovered === index && (
                  <div
                    className="absolute z-10 -top-1 -translate-y-full rounded-md border border-border bg-bg-tertiary px-3 py-2 text-xs shadow-lg whitespace-nowrap"
                    style={{ left: `${Math.min(left, 65)}%` }}
                  >
                    <div className="font-semibold text-text-primary">{row.label ?? row.agent}</div>
                    <div className="text-text-secondary">
                      {formatModel(row.model)}
                      {row.requestedModel && row.requestedModel !== "inherit" ? ` (지정: ${row.requestedModel})` : ""}
                    </div>
                    <div className="text-text-secondary">
                      {formatDuration(row.end - row.start)} · 토큰 {formatTokens(row.tokens)} · 도구 {row.toolUses ?? "—"}회
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div className="flex items-center gap-3 mt-2">
          <div className="w-44 shrink-0" />
          <div className="relative flex-1 h-5 border-t border-border text-[10px] text-text-muted">
            {ticks.map((tick) => (
              <span key={tick} className="absolute -translate-x-1/2 pt-1" style={{ left: `${tick * 100}%` }}>
                {formatDuration(total * tick)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="mt-6 text-xs text-text-muted hover:text-text-primary underline cursor-pointer"
        onClick={() => setShowTable((value) => !value)}
      >
        {showTable ? "표 숨기기" : "표로 보기"}
      </button>
      {showTable && (
        <table className="w-full text-xs mt-3">
          <thead>
            <tr className="text-left text-text-secondary border-b border-border">
              <th className="py-2 pr-3">에이전트</th>
              <th className="py-2 pr-3">모델</th>
              <th className="py-2 pr-3">시작(+)</th>
              <th className="py-2 pr-3">소요</th>
              <th className="py-2 pr-3">토큰</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-border/50">
                <td className="py-1.5 pr-3">{row.label ?? row.agent}</td>
                <td className="py-1.5 pr-3">{formatModel(row.model)}</td>
                <td className="py-1.5 pr-3">{formatDuration(row.start - origin)}</td>
                <td className="py-1.5 pr-3">{formatDuration(row.end - row.start)}</td>
                <td className="py-1.5 pr-3">{formatTokens(row.tokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
};
