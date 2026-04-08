import { Card } from './Card';
import { formatDateTime } from '../lib/format';
import type { BuildMetricsData, MatrixMetricKey } from '../types';

type BuildSummaryCardProps = {
  metrics: BuildMetricsData;
  metricKey: MatrixMetricKey;
  onMetricChange: (metric: MatrixMetricKey) => void;
};

const metricOptions: Array<{ value: MatrixMetricKey; label: string }> = [
  { value: 'makespan_sec', label: 'Makespan' },
  { value: 'ttff_sec', label: 'TTFF' },
  { value: 'utilization_pct', label: 'Utilization' },
];

export function BuildSummaryCard({ metrics, metricKey, onMetricChange }: BuildSummaryCardProps) {
  return (
    <Card className="summary-card">
      <div className="summary-layout">
        <div>
          <p className="eyebrow">Selected build</p>
          <h2 className="summary-title">{metrics.buildId}</h2>
          <p className="summary-meta">
            {formatDateTime(metrics.timestamp)} · {metrics.totalTests} tests · {metrics.failures} failures
          </p>
        </div>
        <div className="summary-control-block">
          <label className="field-label" htmlFor="metric-selector">
            Overview matrix metric
          </label>
          <select
            id="metric-selector"
            className="select-input"
            value={metricKey}
            onChange={(event) => onMetricChange(event.target.value as MatrixMetricKey)}
          >
            {metricOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Card>
  );
}
