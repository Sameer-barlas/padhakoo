import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildChartSeries, type ChartGranularity } from '@/lib/stats';
import { formatMinutesAsHours } from '@/lib/dates';

interface StudyBarChartProps {
  secondsByDate: Map<string, number>;
  today: string;
}

const OPTIONS: Array<{ id: ChartGranularity; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

export function StudyBarChart({ secondsByDate, today }: StudyBarChartProps) {
  const [granularity, setGranularity] = useState<ChartGranularity>('day');

  const data = useMemo(
    () => buildChartSeries(secondsByDate, granularity, today),
    [secondsByDate, granularity, today]
  );

  const hasAnyStudy = data.some((d) => d.minutes > 0);
  const subtitle =
    granularity === 'day'
      ? 'Last 7 days'
      : granularity === 'week'
        ? 'Last 8 weeks'
        : 'Last 6 months';

  return (
    <section className="card-surface p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">Focus history</h2>
          <p className="text-sm text-[#5F6B63]">{subtitle}</p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 bg-[#F1F5F2] rounded-xl"
          role="tablist"
          aria-label="Chart range"
        >
          {OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={granularity === opt.id}
              onClick={() => setGranularity(opt.id)}
              className={`px-3.5 min-h-[36px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                granularity === opt.id
                  ? 'bg-white text-[#1F2A24] shadow-sm'
                  : 'text-[#5F6B63] hover:text-[#1F2A24]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {hasAnyStudy ? (
        <div className="h-56 w-full" data-testid="study-bar-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#5F6B63', fontSize: 12, fontWeight: 600 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#5F6B63', fontSize: 12 }}
                tickFormatter={(v: number) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`)}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: '#E6F4EC', opacity: 0.55 }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E6ECE7',
                  boxShadow: '0 8px 20px rgba(31,42,36,0.08)',
                  fontFamily: 'Nunito, sans-serif',
                  fontSize: '13px',
                  fontWeight: 700,
                }}
                formatter={(value) => [formatMinutesAsHours(Number(value ?? 0)), 'Focused']}
              />
              <Bar dataKey="minutes" radius={[8, 8, 4, 4]} maxBarSize={42}>
                {data.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={entry.isCurrent ? '#227A52' : '#9CCEB4'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-44 rounded-xl bg-[#FAFBF7] flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-bold text-[#1F2A24]">Your study chart will grow here</p>
          <p className="text-sm text-[#5F6B63] mt-1">
            Finish a focus block of at least 1 minute to see your progress appear.
          </p>
        </div>
      )}
    </section>
  );
}
