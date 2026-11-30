import { useReport } from "../../context/ReportContext";

export const Header = () => {
  const { loaded, clear } = useReport();
  return (
    <header className="h-16 border-b border-border bg-bg-secondary flex items-center justify-between px-8">
      <h2 className="text-sm text-text-secondary truncate">
        {loaded ? `열린 리포트: ${loaded.source}` : "리포트를 열어 주세요"}
      </h2>
      {loaded && (
        <button type="button" onClick={clear} className="text-xs text-text-muted hover:text-text-primary cursor-pointer">
          닫기
        </button>
      )}
    </header>
  );
};
