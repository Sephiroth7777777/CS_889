import type { CSSProperties } from 'react';
import { Card } from './Card';
import { getMetricValue } from '../lib/data';
import { formatMetricValue, getStrategyDescription, formatWorkerCountLabel } from '../lib/format';
import type { MatrixCell, MatrixMetricKey, SelectionRef } from '../types';

type OverviewMatrixCardProps = {
  matrix: MatrixCell[];
  metricKey: MatrixMetricKey;
  activeTarget: 'A' | 'B';
  onActiveTargetChange: (target: 'A' | 'B') => void;
  selectionA?: SelectionRef;
  selectionB?: SelectionRef;
  onSelectCell: (cell: MatrixCell) => void;
};

type WinnerRef = {
  strategy: string;
  workerCount: number;
};

export function OverviewMatrixCard({
  matrix,
  metricKey,
  activeTarget,
  onActiveTargetChange,
  selectionA,
  selectionB,
  onSelectCell,
}: OverviewMatrixCardProps) {
  const strategies = Array.from(new Set(matrix.map((cell) => cell.strategy)));
  const workerCounts = Array.from(new Set(matrix.map((cell) => cell.workerCount))).sort((a, b) => a - b);
  const columnWinners = buildColumnWinners(matrix, workerCounts, metricKey, strategies);

  return (
    <Card
      title="Overview matrix"
      subtitle="Rows are TCP strategies and columns are worker counts. Background intensity marks the strongest value in each worker-count column for the selected metric; A and B chips are selection markers only."
      action={
        <div className="matrix-target-toggle">
          <button
            type="button"
            className={`mini-pill ${activeTarget === 'A' ? 'mini-pill-active mini-pill-a' : ''}`}
            onClick={() => onActiveTargetChange('A')}
          >
            Assign to A
          </button>
          <button
            type="button"
            className={`mini-pill ${activeTarget === 'B' ? 'mini-pill-active mini-pill-b' : ''}`}
            onClick={() => onActiveTargetChange('B')}
          >
            Assign to B
          </button>
        </div>
      }
      className="matrix-card"
    >
      <div className="matrix-grid" style={{ gridTemplateColumns: `220px repeat(${workerCounts.length}, minmax(118px, 1fr))` }}>
        <div className="matrix-header matrix-corner">TCP strategy</div>
        {workerCounts.map((workerCount) => (
          <div key={workerCount} className="matrix-header">
            {formatWorkerCountLabel(workerCount)}
          </div>
        ))}

        {strategies.flatMap((strategy) => {
          const strategyDescription = getStrategyDescription(strategy);
          return [
            <div
              key={`${strategy}-label`}
              className="matrix-row-label"
              title={`${strategy} — ${strategyDescription}`}
            >
              <span className="matrix-row-title">{strategy}</span>
              <span className="matrix-row-subtitle">{strategyDescription}</span>
            </div>,
            ...workerCounts.map((workerCount) => {
              const cell = matrix.find((item) => item.strategy === strategy && item.workerCount === workerCount);
              if (!cell) {
                return (
                  <div key={`${strategy}-${workerCount}`} className="matrix-cell matrix-cell-empty">
                    —
                  </div>
                );
              }

              const value = getMetricValue(cell, metricKey);
              const isA = selectionA?.strategy === cell.strategy && selectionA?.workerCount === cell.workerCount;
              const isB = selectionB?.strategy === cell.strategy && selectionB?.workerCount === cell.workerCount;
              const winner = columnWinners.get(workerCount);
              const isBest = winner?.strategy === cell.strategy && winner?.workerCount === cell.workerCount;
              const backgroundStyle = buildMetricBackground(metricKey, isBest);

              return (
                <button
                  key={`${strategy}-${workerCount}`}
                  type="button"
                  className={`matrix-cell ${isBest ? 'matrix-cell-best' : ''} ${isA ? 'matrix-cell-a' : ''} ${isB ? 'matrix-cell-b' : ''}`.trim()}
                  style={backgroundStyle}
                  onClick={() => onSelectCell(cell)}
                  title={`${cell.strategy} · ${formatWorkerCountLabel(cell.workerCount)} · ${strategyDescription}`}
                >
                  <div className="matrix-cell-top">
                    {isBest ? <span className="best-marker">Best</span> : <span className="matrix-cell-spacer" />}
                    <div className="matrix-cell-meta">
                      {isA ? <span className="marker marker-a">A</span> : null}
                      {isB ? <span className="marker marker-b">B</span> : null}
                    </div>
                  </div>
                  <div className="matrix-cell-value">{formatMetricValue(metricKey, value)}</div>
                </button>
              );
            }),
          ];
        })}
      </div>
    </Card>
  );
}

function buildColumnWinners(
  matrix: MatrixCell[],
  workerCounts: number[],
  metricKey: MatrixMetricKey,
  strategyOrder: string[],
): Map<number, WinnerRef> {
  const strategyIndex = new Map(strategyOrder.map((strategy, index) => [strategy, index]));
  const winners = new Map<number, WinnerRef>();

  for (const workerCount of workerCounts) {
    if (workerCount <= 1) {
      continue;
    }
    const cells = matrix
      .filter((cell) => cell.workerCount === workerCount)
      .filter((cell) => {
        const value = getMetricValue(cell, metricKey);
        return typeof value === 'number' && Number.isFinite(value);
      })
      .sort((left, right) => {
        const leftValue = getMetricValue(left, metricKey) as number;
        const rightValue = getMetricValue(right, metricKey) as number;

        if (metricKey === 'utilization_pct') {
          if (rightValue !== leftValue) {
            return rightValue - leftValue;
          }
        } else if (leftValue !== rightValue) {
          return leftValue - rightValue;
        }

        return (strategyIndex.get(left.strategy) ?? 0) - (strategyIndex.get(right.strategy) ?? 0);
      });

    const winner = cells[0];
    if (winner) {
      winners.set(workerCount, {
        strategy: winner.strategy,
        workerCount: winner.workerCount,
      });
    }
  }

  return winners;
}

function buildMetricBackground(metricKey: MatrixMetricKey, isBest: boolean): CSSProperties {
  if (!isBest) {
    return {};
  }

  if (metricKey === 'utilization_pct') {
    return {
      background:
        'linear-gradient(180deg, rgba(56, 122, 96, 0.28) 0%, rgba(56, 122, 96, 0.1) 100%), #f8fdf9',
    };
  }

  return {
    background:
      'linear-gradient(180deg, rgba(71, 168, 107, 0.34) 0%, rgba(71, 168, 107, 0.12) 100%), #f8fdf9',
  };
}
