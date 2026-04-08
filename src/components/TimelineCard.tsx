import { useMemo, useRef, useState } from 'react';
import { Card } from './Card';
import { clamp, formatDuration, getStrategyDescription } from '../lib/format';
import type { TimelineConfiguration, TimelineEvent } from '../types';

type TimelineCardProps = {
  title: string;
  data: TimelineConfiguration;
};

type Tick = {
  value: number;
  x: number;
};

const LEFT_GUTTER = 68;
const AXIS_HEIGHT = 34;
const LANE_HEIGHT = 22;
const LANE_GAP = 10;
const MIN_SCALE = 1;
const MAX_SCALE = 25;

export function TimelineCard({ title, data }: TimelineCardProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ pointerId: number; startX: number; startPan: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [panPx, setPanPx] = useState(0);

  const timelineWidth = Math.max((viewportRef.current?.clientWidth ?? 900) - LEFT_GUTTER, 420);
  const basePxPerSec = timelineWidth / Math.max(data.makespanSec, 1);
  const pxPerSec = basePxPerSec * scale;
  const scaledWidth = data.makespanSec * pxPerSec;
  const minPan = Math.min(0, timelineWidth - scaledWidth);
  const boundedPan = clamp(panPx, minPan, 0);
  const laneHeightTotal = LANE_HEIGHT + LANE_GAP;
  const contentHeight = data.workerCount * laneHeightTotal + 20;
  const bodyHeight = Math.min(Math.max(240, contentHeight), 640);

  const ttffEvent = useMemo(() => pickTtffEvent(data.events, data.ttffSec), [data.events, data.ttffSec]);
  const ttffX = typeof data.ttffSec === 'number' ? LEFT_GUTTER + boundedPan + data.ttffSec * pxPerSec : undefined;

  const ticks = useMemo(() => {
    const visibleStartSec = clamp(-boundedPan / pxPerSec, 0, data.makespanSec);
    const visibleEndSec = clamp((timelineWidth - boundedPan) / pxPerSec, 0, data.makespanSec);
    const targetTickCount = Math.max(4, Math.floor(timelineWidth / 110));
    const targetStep = Math.max((visibleEndSec - visibleStartSec) / targetTickCount, 0.5);
    const step = pickTickStep(targetStep);
    const startTick = Math.floor(visibleStartSec / step) * step;
    const result: Tick[] = [];

    for (let value = startTick; value <= visibleEndSec + step; value += step) {
      if (value < 0 || value > data.makespanSec) {
        continue;
      }
      result.push({
        value,
        x: LEFT_GUTTER + boundedPan + value * pxPerSec,
      });
    }
    return result;
  }, [boundedPan, data.makespanSec, pxPerSec, timelineWidth]);

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const pointerX = event.clientX - rect.left - LEFT_GUTTER;
    const focusSec = clamp((pointerX - boundedPan) / pxPerSec, 0, data.makespanSec);
    const nextScale = clamp(scale * (event.deltaY > 0 ? 0.9 : 1.12), MIN_SCALE, MAX_SCALE);
    const nextPxPerSec = basePxPerSec * nextScale;
    const nextScaledWidth = data.makespanSec * nextPxPerSec;
    const nextMinPan = Math.min(0, timelineWidth - nextScaledWidth);
    const nextPan = clamp(pointerX - focusSec * nextPxPerSec, nextMinPan, 0);
    setScale(nextScale);
    setPanPx(nextPan);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPan: boundedPan,
    };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }
    const delta = event.clientX - dragState.startX;
    setPanPx(clamp(dragState.startPan + delta, minPan, 0));
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStateRef.current?.pointerId === event.pointerId) {
      dragStateRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <Card
      title="Timeline"
      subtitle="Worker lanes, aligned time axis, drag-to-pan, and horizontal zoom for the selected TCP strategy and worker count."
      action={<div className="timeline-caption">Showing {title}</div>}
      className="timeline-card"
    >
      <div className="timeline-shell">
        <div className="timeline-axis-box" ref={viewportRef}>
          <svg width="100%" height={AXIS_HEIGHT} className="timeline-axis-svg">
            {ticks.map((tick) => (
              <g key={`axis-${tick.value}`} transform={`translate(${tick.x}, 0)`}>
                <line y1={18} y2={28} className="axis-tick" />
                <text y={14} textAnchor="middle" className="axis-label">
                  {formatDuration(tick.value)}
                </text>
              </g>
            ))}
            <line x1={LEFT_GUTTER} x2={LEFT_GUTTER + timelineWidth} y1={28} y2={28} className="axis-baseline" />
          </svg>
        </div>

        <div
          className="timeline-body-box"
          style={{ height: bodyHeight }}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <svg width="100%" height={contentHeight} className="timeline-body-svg">
            {Array.from({ length: data.workerCount }, (_, worker) => {
              const y = worker * laneHeightTotal + 10;
              const isTtffLane = ttffEvent?.worker === worker;
              return (
                <g key={`lane-${worker}`}>
                  <rect
                    x={LEFT_GUTTER}
                    y={y}
                    width={timelineWidth}
                    height={LANE_HEIGHT}
                    rx={10}
                    className={isTtffLane ? 'lane-bg lane-bg-ttff' : 'lane-bg'}
                  />
                  <text x={16} y={y + 16} className={isTtffLane ? 'lane-label lane-label-ttff' : 'lane-label'}>
                    W{worker}
                  </text>
                  {isTtffLane ? (
                    <text x={LEFT_GUTTER + 10} y={y + 16} className="ttff-lane-note">
                      first fail lane
                    </text>
                  ) : null}
                </g>
              );
            })}

            {ticks.map((tick) => (
              <line
                key={`grid-${tick.value}`}
                x1={tick.x}
                x2={tick.x}
                y1={8}
                y2={contentHeight - 10}
                className="timeline-grid"
              />
            ))}

            {data.events.map((event, index) => {
              const y = event.worker * laneHeightTotal + 12;
              const x = LEFT_GUTTER + boundedPan + event.startSec * pxPerSec;
              const width = Math.max(3, (event.endSec - event.startSec) * pxPerSec);
              const visibleRight = LEFT_GUTTER + timelineWidth;
              const isTtffEvent = ttffEvent === event;
              if (x + width < LEFT_GUTTER || x > visibleRight) {
                return null;
              }
              return (
                <g key={`${event.testName}-${index}`}>
                  <rect
                    x={x}
                    y={y}
                    width={width}
                    height={LANE_HEIGHT - 4}
                    rx={8}
                    className={event.outcome === 'fail' ? 'bar-fail' : 'bar-pass'}
                  />
                  {isTtffEvent ? (
                    <>
                      <rect
                        x={x - 1.5}
                        y={y - 1.5}
                        width={width + 3}
                        height={LANE_HEIGHT - 1}
                        rx={9}
                        className="ttff-bar-outline"
                      />
                      <text x={x + Math.min(width / 2, 56)} y={y - 5} textAnchor="middle" className="ttff-bar-label">
                        First failing test
                      </text>
                    </>
                  ) : null}
                  {width > 92 ? (
                    <text x={x + 8} y={y + 14} className="bar-label">
                      {event.testName}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {typeof ttffX === 'number' && ttffX >= LEFT_GUTTER - 2 && ttffX <= LEFT_GUTTER + timelineWidth + 2 ? (
              <g className="ttff-overlay">
                <line x1={ttffX} x2={ttffX} y1={8} y2={contentHeight - 10} className="ttff-line" />
                <rect x={ttffX + 8} y={10} width={56} height={20} rx={10} className="ttff-label-pill" />
                <text x={ttffX + 36} y={24} textAnchor="middle" className="ttff-label-text">
                  TTFF
                </text>
              </g>
            ) : null}
          </svg>
        </div>

        <div className="timeline-footer">
          <span>Makespan: {formatDuration(data.makespanSec)}</span>
          <span>Worker count: {data.workerCount}</span>
          <span title={getStrategyDescription(data.strategy)}>
            TCP strategy: {data.strategy} · {getStrategyDescription(data.strategy)}
          </span>
          {typeof data.ttffSec === 'number' ? <span>TTFF: {formatDuration(data.ttffSec)}</span> : <span>TTFF: —</span>}
          <span>Drag to pan · wheel to zoom</span>
        </div>
      </div>
    </Card>
  );
}

function pickTtffEvent(events: TimelineEvent[], ttffSec?: number): TimelineEvent | undefined {
  const failedEvents = events.filter((event) => event.outcome === 'fail');
  if (failedEvents.length === 0) {
    return undefined;
  }

  if (typeof ttffSec === 'number' && Number.isFinite(ttffSec)) {
    return failedEvents.reduce((best, event) => {
      if (!best) {
        return event;
      }
      const bestDistance = Math.abs(best.endSec - ttffSec);
      const eventDistance = Math.abs(event.endSec - ttffSec);
      if (eventDistance !== bestDistance) {
        return eventDistance < bestDistance ? event : best;
      }
      return event.endSec < best.endSec ? event : best;
    }, undefined as TimelineEvent | undefined);
  }

  return failedEvents.reduce((best, event) => {
    if (!best || event.endSec < best.endSec) {
      return event;
    }
    return best;
  }, undefined as TimelineEvent | undefined);
}

function pickTickStep(targetStep: number): number {
  const steps = [0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600];
  for (const step of steps) {
    if (step >= targetStep) {
      return step;
    }
  }
  return 3600;
}
