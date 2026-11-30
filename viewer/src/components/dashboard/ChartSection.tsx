import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "../common/Card";

interface VerdictByReviewer {
  name: string;
  confirmed: number;
  rejected: number;
}

const CONFIRMED_COLOR = "#338ced";
const REJECTED_COLOR = "#737373";

/** 리뷰어별로 낸 지적이 판정에서 몇 건 확인되고 몇 건 기각됐는지 보여 준다 (오탐 비율). */
export const ChartSection = ({ data }: { data: VerdictByReviewer[] }) => (
  <Card>
    <h3 className="text-xl font-semibold mb-1">리뷰어별 판정 결과</h3>
    <p className="text-xs text-text-muted mb-4">기각 비율이 높을수록 judge가 걸러 낸 오탐이 많다는 뜻입니다.</p>
    <ResponsiveContainer width="100%" height={Math.max(data.length * 44 + 40, 140)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }} barCategoryGap={10}>
        <XAxis type="number" allowDecimals={false} tick={{ fill: "#A3A3A3", fontSize: 12 }} stroke="#2A2A2A" />
        <YAxis type="category" dataKey="name" width={130} tick={{ fill: "#A3A3A3", fontSize: 12 }} stroke="#2A2A2A" />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          contentStyle={{ backgroundColor: "#1F1F1F", border: "1px solid #2A2A2A", borderRadius: 6, fontSize: 12 }}
          labelStyle={{ color: "#FAFAFA" }}
          itemStyle={{ color: "#A3A3A3" }}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: "#A3A3A3" }} />
        <Bar dataKey="confirmed" name="확인됨" stackId="verdict" fill={CONFIRMED_COLOR} stroke="#171717" strokeWidth={2} />
        <Bar
          dataKey="rejected"
          name="기각"
          stackId="verdict"
          fill={REJECTED_COLOR}
          stroke="#171717"
          strokeWidth={2}
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  </Card>
);
