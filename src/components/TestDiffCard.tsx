import { Card } from './Card';
import { formatSignedSeconds, formatWorkerShift } from '../lib/format';
import type { BuildSelection, TimelineConfiguration, TimelineEvent } from '../types';

type TestDiffCardProps = {
  configA?: TimelineConfiguration;
  configB?: TimelineConfiguration;
  selectionA?: BuildSelection;
  selectionB?: BuildSelection;
};

type DiffRow = {
  testName: string;
  deltaStartSec: number;
  workerA: number;
  workerB: number;
  failA: boolean;
  failB: boolean;
};

const MAX_ROWS = 18;

export function TestDiffCard({ configA, configB, selectionA, selectionB }: TestDiffCardProps) {
  if (!configA || !configB || !selectionA || !selectionB) {
    return (
      <Card
        title="Test-level A/B diff"
        subtitle="Choose A and B to compare how individual tests move earlier or later between the two configurations."
        className="diff-card"
      >
        <div className="empty-state">Pick two overview-matrix cells to compare test-level timing shifts.</div>
      </Card>
    );
  }

  const rows = buildDiffRows(configA.events, configB.events);

  if (rows.length === 0) {
    return (
      <Card
        title="Test-level A/B diff"
        subtitle="Centered zero baseline: left means B starts earlier, right means B starts later."
        className="diff-card"
      >
        <div className="empty-state">No comparable test-level timing differences were found between A and B.</div>
      </Card>
    );
  }

  const visibleRows = rows.slice(0, MAX_ROWS);
  const maxAbs = Math.max(...visibleRows.map((row) => Math.abs(row.deltaStartSec)), 0.001);

  return (
    <Card
      title="Test-level A/B diff"
      subtitle="Centered zero baseline: left = B earlier, right = B later. Lane shifts help explain why the two selections differ."
      className="diff-card"
    >
      <div className="diff-context-row">
        <span className="selection-pill selection-pill-a">
          A · {selectionA.ref.strategy} · {selectionA.ref.workerCount}W
        </span>
        <span className="selection-pill selection-pill-b">
          B · {selectionB.ref.strategy} · {selectionB.ref.workerCount}W
        </span>
        <span className="diff-count-note">Top {visibleRows.length} of {rows.length} moved tests</span>
      </div>

      <div className="diff-poles">
        <span>B earlier</span>
        <span>Zero</span>
        <span>B later</span>
      </div>

      <div className="diff-list">
        {visibleRows.map((row) => {
          const widthPct = (Math.abs(row.deltaStartSec) / maxAbs) * 50;
          const barStyle =
            row.deltaStartSec < 0
              ? ({ right: '50%', width: `${widthPct}%` } as const)
              : ({ left: '50%', width: `${widthPct}%` } as const);
          return (
            <div key={row.testName} className="diff-row">
              <div className="diff-row-head">
                <div className="diff-test-labels">
                  <strong className="diff-test-name">{row.testName}</strong>
                  <span className="diff-lane-shift">{formatWorkerShift(row.workerA, row.workerB)}</span>
                </div>
                <div className="diff-row-meta">
                  {row.failA || row.failB ? (
                    <span className="diff-fail-meta">{row.failA ? 'A fail' : ''}{row.failA && row.failB ? ' · ' : ''}{row.failB ? 'B fail' : ''}</span>
                  ) : null}
                  <strong>{formatSignedSeconds(row.deltaStartSec)}</strong>
                </div>
              </div>
              <div className="diff-track-shell">
                <div className="diff-track" />
                <div className="diff-zero-line" />
                <div
                  className={`diff-bar ${row.deltaStartSec < 0 ? 'diff-bar-left' : 'diff-bar-right'}`}
                  style={barStyle}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function buildDiffRows(eventsA: TimelineEvent[], eventsB: TimelineEvent[]): DiffRow[] {
  const mapA = new Map(eventsA.map((event) => [event.testName, event]));
  const mapB = new Map(eventsB.map((event) => [event.testName, event]));
  const rows: DiffRow[] = [];

  for (const [testName, eventA] of mapA.entries()) {
    const eventB = mapB.get(testName);
    if (!eventB) {
      continue;
    }
    const deltaStartSec = eventB.startSec - eventA.startSec;
    rows.push({
      testName,
      deltaStartSec,
      workerA: eventA.worker,
      workerB: eventB.worker,
      failA: eventA.outcome === 'fail',
      failB: eventB.outcome === 'fail',
    });
  }

  return rows
    .filter((row) => Math.abs(row.deltaStartSec) > 1e-6 || row.workerA !== row.workerB)
    .sort((left, right) => {
      const magnitude = Math.abs(right.deltaStartSec) - Math.abs(left.deltaStartSec);
      if (Math.abs(magnitude) > 1e-6) {
        return magnitude;
      }
      return left.testName.localeCompare(right.testName);
    });
}
