import type { Severity } from "../types/report";

export const formatDate = (dateString: string): string =>
  new Date(dateString).toLocaleString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const formatDuration = (ms: number | undefined): string => {
  if (ms === undefined) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}초`;
  return `${Math.floor(seconds / 60)}분 ${Math.round(seconds % 60)}초`;
};

export const formatTokens = (tokens: number | undefined): string => {
  if (tokens === undefined) return "—";
  return tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens);
};

/** claude-sonnet-4-6 → sonnet-4-6 처럼 짧게 보여 준다. */
export const formatModel = (model: string | undefined): string => (model ? model.replace(/^claude-/, "") : "—");

export const getSeverityBadgeClass = (severity: Severity): string => {
  const classes = {
    high: "bg-error/10 text-error border-error",
    medium: "bg-warning/10 text-warning border-warning",
    low: "bg-gray-500/10 text-gray-400 border-gray-500",
  };
  return classes[severity];
};
