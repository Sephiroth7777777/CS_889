import { Card } from './Card';
import {
  formatMetricDelta,
  formatMetricValue,
  formatWorkerCountLabel,
  getMetricDeltaMeaning,
  getMetricDeltaTone,
  getStrategyDescription,
} from '../lib/format';
import type { BuildSelection, MatrixMetricKey } from '../types';

type SelectedMetricsCardProps = {
  selectionA?: BuildSelection;
  selectionB?: BuildSelection;
  metricKey: MatrixMetricKey;
};

const ROWS: Array<{ key: MatrixMetricKey; label: string }> = [
  { key: 'makespan_sec', label: 'Makespan' },
  { key: 'ttff_sec', label: 'TTFF' },
  { key: 'utilization_pct', label: 'Utilization' },
];

export function SelectedMetricsCard({ selectionA, selectionB, metricKey }: SelectedMetricsCardProps) {
  if (!selectionA || !selectionB) {
    return (
      <Card title="A/B comparison" subtitle="Choose two overview-matrix cells to compare the current A and B selections.">
        <div className="empty-state">Pick two matrix cells to compare A and B.</div>
      </Card>
    );
  }

  return (
    <Card
      title="Strategy Comparison"
      className="comparison-card"
    >
      <div className="comparison-selection-inline">
        <div
          className="comparison-selection-pill comparison-selection-pill-a"
          title={`${selectionA.ref.strategy} — ${getStrategyDescription(selectionA.ref.strategy)}`}
        >
          <span className="bar-tag bar-tag-a">A</span>
          <span className="comparison-selection-pill-text">
            <strong>{selectionA.ref.strategy}</strong>
            <span>{getStrategyDescription(selectionA.ref.strategy)}</span>
            <span>{formatWorkerCountLabel(selectionA.ref.workerCount)}</span>
          </span>
        </div>
        <div
          className="comparison-selection-pill comparison-selection-pill-b"
          title={`${selectionB.ref.strategy} — ${getStrategyDescription(selectionB.ref.strategy)}`}
        >
          <span className="bar-tag bar-tag-b">B</span>
          <span className="comparison-selection-pill-text">
            <strong>{selectionB.ref.strategy}</strong>
            <span>{getStrategyDescription(selectionB.ref.strategy)}</span>
            <span>{formatWorkerCountLabel(selectionB.ref.workerCount)}</span>
          </span>
        </div>
      </div>

      <div className="comparison-metric-stack">
        {ROWS.map((row) => (
          <ComparisonMetricRow
            key={row.key}
            label={row.label}
            metricKey={row.key}
            active={row.key === metricKey}
            aValue={selectionA.metrics[row.key]}
            bValue={selectionB.metrics[row.key]}
          />
        ))}
      </div>
    </Card>
  );
}

function ComparisonMetricRow({
  label,
  metricKey,
  active,
  aValue,
  bValue,
}: {
  label: string;
  metricKey: MatrixMetricKey;
  active: boolean;
  aValue?: number;
  bValue?: number;
}) {
  const domainValues = [aValue, bValue].filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  );
  const maxValue = Math.max(...domainValues, 1);
  const aPct = typeof aValue === 'number' ? (aValue / maxValue) * 100 : undefined;
  const bPct = typeof bValue === 'number' ? (bValue / maxValue) * 100 : undefined;
  const deltaTone = getMetricDeltaTone(metricKey, aValue, bValue);
  const deltaMeaning = getMetricDeltaMeaning(metricKey, aValue, bValue);

  return (
    <div className={`comparison-metric-row ${active ? 'comparison-metric-row-active' : ''}`.trim()}>
      <div className="comparison-metric-head">
        <div className="comparison-metric-title-row">
          <strong>{label}</strong>
          {active ? <span className="active-metric-chip">Matrix metric</span> : null}
        </div>
        <strong
          className={`comparison-metric-delta-chip comparison-metric-delta-chip-${deltaTone}`}
          title={deltaMeaning}
        >
          Δ (B−A) {formatMetricDelta(metricKey, aValue, bValue)}
          <span className="comparison-metric-delta-note">{deltaMeaning}</span>
        </strong>
      </div>

      <div className="comparison-bar-stack">
        <MetricBarRow target="A" value={aValue} widthPct={aPct} metricKey={metricKey} />
        <MetricBarRow target="B" value={bValue} widthPct={bPct} metricKey={metricKey} />
      </div>
    </div>
  );
}

function MetricBarRow({
  target,
  value,
  widthPct,
  metricKey,
}: {
  target: 'A' | 'B';
  value?: number;
  widthPct?: number;
  metricKey: MatrixMetricKey;
}) {
  return (
    <div className="comparison-bar-row">
      <span className={`bar-tag ${target === 'A' ? 'bar-tag-a' : 'bar-tag-b'}`}>{target}</span>
      <div className="comparison-bar-track">
        {typeof widthPct === 'number' ? (
          <div
            className={`comparison-bar-fill ${target === 'A' ? 'comparison-bar-fill-a' : 'comparison-bar-fill-b'}`}
            style={{ width: `${Math.max(4, widthPct)}%` }}
          />
        ) : null}
      </div>
      <strong className="comparison-bar-value">{formatMetricValue(metricKey, value)}</strong>
    </div>
  );
}
