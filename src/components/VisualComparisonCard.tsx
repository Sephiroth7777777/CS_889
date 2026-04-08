import { Card } from './Card';
import { formatMetricDelta, formatMetricValue } from '../lib/format';
import type { BuildSelection, MatrixMetricKey } from '../types';

type VisualComparisonCardProps = {
  selectionA?: BuildSelection;
  selectionB?: BuildSelection;
  metricKey: MatrixMetricKey;
};

const SUMMARY_ROWS: Array<{ key: MatrixMetricKey; label: string }> = [
  { key: 'ttff_sec', label: 'TTFF' },
  { key: 'makespan_sec', label: 'Makespan' },
  { key: 'utilization_pct', label: 'Utilization' },
];

export function VisualComparisonCard({ selectionA, selectionB, metricKey }: VisualComparisonCardProps) {
  if (!selectionA || !selectionB) {
    return (
      <Card title="Selection overview" subtitle="Compact summary of the current A/B pairing.">
        <div className="empty-state">Choose A and B in the overview matrix.</div>
      </Card>
    );
  }

  return (
    <Card title="Selection overview" subtitle="Strategy and worker-count pairing stay coordinated across the views.">
      <div className="overview-pair-grid">
        <div className="selection-overview-block selection-overview-a">
          <span className="bar-tag bar-tag-a">A</span>
          <div>
            <strong>{selectionA.ref.strategy}</strong>
            <div className="selection-overview-meta">{selectionA.ref.workerCount} workers</div>
          </div>
        </div>
        <div className="selection-overview-block selection-overview-b">
          <span className="bar-tag bar-tag-b">B</span>
          <div>
            <strong>{selectionB.ref.strategy}</strong>
            <div className="selection-overview-meta">{selectionB.ref.workerCount} workers</div>
          </div>
        </div>
      </div>

      <div className="mini-delta-stack">
        {SUMMARY_ROWS.map((row) => (
          <MiniDeltaRow
            key={row.key}
            label={row.label}
            active={row.key === metricKey}
            metricKey={row.key}
            aValue={selectionA.metrics[row.key]}
            bValue={selectionB.metrics[row.key]}
          />
        ))}
      </div>
    </Card>
  );
}

function MiniDeltaRow({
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
  const delta = typeof aValue === 'number' && typeof bValue === 'number' ? bValue - aValue : undefined;
  const maxAbs = Math.max(Math.abs(delta ?? 0), 1);
  const widthPct = typeof delta === 'number' ? (Math.abs(delta) / maxAbs) * 50 : 0;

  return (
    <div className={`mini-delta-row ${active ? 'mini-delta-row-active' : ''}`.trim()}>
      <div className="mini-delta-head">
        <span>{label}</span>
        <strong>{formatMetricDelta(metricKey, aValue, bValue)}</strong>
      </div>
      <div className="mini-delta-visual">
        <div className="mini-delta-axis" />
        {typeof delta === 'number' ? (
          <div
            className={`mini-delta-bar ${delta < 0 ? 'mini-delta-bar-left' : 'mini-delta-bar-right'}`}
            style={delta < 0 ? { right: '50%', width: `${widthPct}%` } : { left: '50%', width: `${widthPct}%` }}
          />
        ) : null}
      </div>
      <div className="mini-delta-values">
        <span>{formatMetricValue(metricKey, aValue)}</span>
        <span>{formatMetricValue(metricKey, bValue)}</span>
      </div>
    </div>
  );
}
