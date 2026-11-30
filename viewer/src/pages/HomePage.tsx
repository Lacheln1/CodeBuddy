import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/common/Card";
import { Button } from "../components/common/Button";
import { useReport } from "../context/ReportContext";
import { ROLE_COLORS, ROLE_LABELS, ROLE_ORDER } from "../utils/agents";

interface SampleEntry {
  file: string;
  title: string;
  description: string;
}

const PIPELINE: { role: (typeof ROLE_ORDER)[number]; detail: string }[] = [
  { role: "explore", detail: "영역을 나눠 1~3개 병렬" },
  { role: "plan", detail: "재현·완료 기준 포함, 사람이 승인" },
  { role: "implement", detail: "재현 → 수정 → 검증" },
  { role: "review", detail: "diff 기준 2~5개 병렬" },
  { role: "judge", detail: "코드와 대조해 오탐 제거" },
];

export const HomePage = () => {
  const { loadFromText } = useReport();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [samples, setSamples] = useState<SampleEntry[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    fetch("/samples/index.json")
      .then((response) => (response.ok ? response.json() : []))
      .then((list: SampleEntry[]) => setSamples(list))
      .catch(() => setSamples([]));
  }, []);

  const open = (text: string, source: string) => {
    const problems = loadFromText(text, source);
    if (problems) {
      setErrors(problems);
      return;
    }
    navigate("/report");
  };

  const openFile = async (file: File | undefined) => {
    if (file) open(await file.text(), file.name);
  };

  const openSample = async (sample: SampleEntry) => {
    const response = await fetch(`/samples/${sample.file}`);
    open(await response.text(), sample.title);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void openFile(event.dataTransfer.files[0]);
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-8">
      <section>
        <h1 className="text-3xl font-bold mb-2">CodeBuddy 리포트 뷰어</h1>
        <p className="text-text-secondary">
          Claude Code 플러그인 <code className="text-accent">codebuddy</code>가 남긴 <code>report.json</code>을 엽니다.
          서브에이전트가 언제 병렬로 돌았는지, 어떤 모델을 썼는지, 리뷰 지적 중 무엇이 확인되고 기각됐는지 볼 수 있습니다.
        </p>
      </section>

      <Card className="hover:border-border">
        <h2 className="text-sm text-text-muted uppercase tracking-wider mb-4">/codebuddy 파이프라인</h2>
        <ol className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {PIPELINE.map((step, index) => (
            <li key={step.role} className="rounded-lg border border-border p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: ROLE_COLORS[step.role] }} />
                <span className="text-sm font-semibold">
                  {index + 1}. {ROLE_LABELS[step.role]}
                </span>
              </div>
              <p className="text-xs text-text-secondary">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
          dragging ? "border-accent bg-accent/5" : "border-border"
        }`}
      >
        <p className="text-text-secondary mb-4">
          <code>.codebuddy/runs/&lt;id&gt;/report.json</code>을 여기에 끌어다 놓거나
        </p>
        <Button type="button" onClick={() => fileInput.current?.click()}>
          파일 선택
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void openFile(event.target.files?.[0])}
        />
        <p className="text-xs text-text-muted mt-4">파일은 브라우저 안에서만 읽고 어디에도 업로드하지 않습니다.</p>
      </div>

      {errors.length > 0 && (
        <Card className="border-error hover:border-error">
          <h3 className="font-semibold text-error mb-2">report.json 형식이 맞지 않습니다</h3>
          <ul className="text-xs text-text-secondary list-disc pl-5 space-y-1">
            {errors.map((error) => (
              <li key={error} className="font-mono">
                {error}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {samples.length > 0 && (
        <section>
          <h2 className="text-sm text-text-muted uppercase tracking-wider mb-3">샘플 실행 결과</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {samples.map((sample) => (
              <button key={sample.file} type="button" onClick={() => void openSample(sample)} className="text-left cursor-pointer">
                <Card>
                  <h3 className="font-semibold mb-1">{sample.title}</h3>
                  <p className="text-sm text-text-secondary">{sample.description}</p>
                </Card>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
