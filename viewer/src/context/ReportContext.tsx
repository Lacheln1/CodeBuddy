import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import { parseReport } from "../types/report";
import type { Report } from "../types/report";

interface LoadedReport {
  report: Report;
  /** 파일 이름 또는 샘플 제목 */
  source: string;
}

interface ReportContextValue {
  loaded: LoadedReport | null;
  /** JSON 문자열을 검증해 불러온다. 실패하면 오류 목록을 돌려준다. */
  loadFromText: (text: string, source: string) => string[] | null;
  clear: () => void;
}

const STORAGE_KEY = "codebuddy:report";
const ReportContext = createContext<ReportContextValue | null>(null);

const restore = (): LoadedReport | null => {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (!saved) return null;
  const { text, source } = JSON.parse(saved) as { text: string; source: string };
  const result = parseReport(text);
  return result.ok ? { report: result.report, source } : null;
};

export const ReportProvider = ({ children }: { children: ReactNode }) => {
  const [loaded, setLoaded] = useState<LoadedReport | null>(restore);

  const loadFromText = useCallback((text: string, source: string) => {
    const result = parseReport(text);
    if (!result.ok) return result.errors;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ text, source }));
    setLoaded({ report: result.report, source });
    return null;
  }, []);

  const clear = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setLoaded(null);
  }, []);

  return <ReportContext.Provider value={{ loaded, loadFromText, clear }}>{children}</ReportContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useReport = (): ReportContextValue => {
  const value = useContext(ReportContext);
  if (!value) throw new Error("useReport는 ReportProvider 안에서만 쓸 수 있습니다");
  return value;
};
