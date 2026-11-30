import type { Report } from "../../types/report";
import { STAGE_LABELS } from "../../utils/agents";

const STATUS_STYLE = {
  done: { icon: "✓", className: "border-success text-success" },
  skipped: { icon: "–", className: "border-border text-text-muted" },
  failed: { icon: "✕", className: "border-error text-error" },
} as const;

const STATUS_LABEL = { done: "완료", skipped: "건너뜀", failed: "실패" } as const;

export const StageStepper = ({ stages }: { stages: Report["stages"] }) => (
  <ol className="flex flex-wrap gap-2">
    {stages.map((stage) => {
      const style = STATUS_STYLE[stage.status];
      return (
        <li
          key={stage.name}
          className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${style.className}`}
          title={stage.note ?? STATUS_LABEL[stage.status]}
        >
          <span aria-hidden>{style.icon}</span>
          <span>{STAGE_LABELS[stage.name]}</span>
          <span className="sr-only">{STATUS_LABEL[stage.status]}</span>
        </li>
      );
    })}
  </ol>
);
