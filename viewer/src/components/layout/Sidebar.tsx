import { NavLink } from "react-router-dom";
import { useReport } from "../../context/ReportContext";
import { REVIEWER_META } from "../../utils/agents";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-4 py-2 rounded-lg text-sm transition-colors ${
    isActive ? "bg-accent/10 text-accent font-medium" : "text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
  }`;

export const Sidebar = () => {
  const { loaded } = useReport();

  return (
    <aside className="w-[250px] h-screen bg-bg-secondary border-r border-border flex flex-col fixed left-0 top-0">
      <div className="p-6 border-b border-border">
        <h1 className="text-xl font-bold text-text-primary">CodeBuddy</h1>
        <p className="text-xs text-text-muted mt-1">Claude Code 에이전트 팀 리포트</p>
      </div>

      <nav className="p-4 flex flex-col gap-1">
        <NavLink to="/" end className={linkClass}>
          리포트 열기
        </NavLink>
        {loaded && (
          <NavLink to="/report" end className={linkClass}>
            실행 결과
          </NavLink>
        )}
      </nav>

      {loaded && loaded.report.reviews.length > 0 && (
        <div className="p-4 mt-2">
          <h3 className="text-xs text-text-muted uppercase tracking-wider mb-3 px-4">리뷰어</h3>
          <div className="flex flex-col gap-1">
            {loaded.report.reviews.map((review) => (
              <NavLink key={review.agent} to={`/report/reviewer/${review.agent}`} className={linkClass}>
                <span className="mr-2">{REVIEWER_META[review.agent].icon}</span>
                {REVIEWER_META[review.agent].label}
                <span className="float-right text-text-muted">{review.status === "ok" ? review.score : "—"}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
