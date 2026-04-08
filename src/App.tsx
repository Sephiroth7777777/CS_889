import { useEffect, useMemo, useState } from 'react';
import './styles.css';
import { BuildListCard } from './components/BuildListCard';
import { BuildSummaryCard } from './components/BuildSummaryCard';
import { OverviewMatrixCard } from './components/OverviewMatrixCard';
import { SelectedMetricsCard } from './components/SelectedMetricsCard';
import { SidebarIntroCard } from './components/SidebarIntroCard';
import { TimelineCard } from './components/TimelineCard';
import {
  buildSelectionFromRef,
  getTimelineConfig,
  loadEvents,
  loadIndex,
  loadMetrics,
} from './lib/data';
import { formatWorkerCountLabel } from './lib/format';
import type {
  BuildEventsData,
  BuildListItem,
  BuildMetricsData,
  BuildSelection,
  DatasetSummary,
  MatrixCell,
  MatrixMetricKey,
  SelectionRef,
} from './types';

export default function App() {
  const [dataset, setDataset] = useState<DatasetSummary | null>(null);
  const [builds, setBuilds] = useState<BuildListItem[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState<string | null>(null);
  const [selectedBuild, setSelectedBuild] = useState<BuildListItem | null>(null);
  const [metrics, setMetrics] = useState<BuildMetricsData | null>(null);
  const [eventsData, setEventsData] = useState<BuildEventsData | null>(null);
  const [metricKey, setMetricKey] = useState<MatrixMetricKey>('makespan_sec');
  const [failedOnly, setFailedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [activeTarget, setActiveTarget] = useState<'A' | 'B'>('A');
  const [selectionA, setSelectionA] = useState<SelectionRef | undefined>(undefined);
  const [selectionB, setSelectionB] = useState<SelectionRef | undefined>(undefined);
  const [timelineTarget, setTimelineTarget] = useState<'A' | 'B'>('A');
  const [isLoading, setIsLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        setIsLoading(true);
        setError(null);
        const nextDataset = await loadIndex();
        if (cancelled) {
          return;
        }
        setDataset(nextDataset);
        setBuilds(nextDataset.builds);
        const firstBuild = nextDataset.builds[0] ?? null;
        setSelectedBuildId(firstBuild?.buildId ?? null);
      } catch (loadError) {
        if (!cancelled) {
          setError((loadError as Error).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const nextSelected = builds.find((build) => build.buildId === selectedBuildId) ?? null;
    setSelectedBuild(nextSelected);
  }, [builds, selectedBuildId]);

  useEffect(() => {
    if (!selectedBuild) {
      return;
    }

    const buildForLoad = selectedBuild;
    let cancelled = false;

    async function loadBuildDetails() {
      try {
        setDetailLoading(true);
        setError(null);
        const [nextMetrics, nextEvents] = await Promise.all([
          loadMetrics(buildForLoad.metricsPath),
          loadEvents(buildForLoad.eventsPath),
        ]);
        if (cancelled) {
          return;
        }
        setMetrics(nextMetrics);
        setEventsData(nextEvents);
        setMetricKey(nextMetrics.defaultMetric);

        const fallbackA = nextMetrics.matrix[0];
        const fallbackB = nextMetrics.matrix[Math.min(1, nextMetrics.matrix.length - 1)] ?? fallbackA;
        const initialA = buildSelectionFromRef(nextMetrics.matrix, nextMetrics.initialA) ?? fallbackA;
        const initialB = buildSelectionFromRef(nextMetrics.matrix, nextMetrics.initialB) ?? fallbackB;

        setSelectionA(initialA ? { strategy: initialA.strategy, workerCount: initialA.workerCount } : undefined);
        setSelectionB(initialB ? { strategy: initialB.strategy, workerCount: initialB.workerCount } : undefined);
        setActiveTarget('A');
        setTimelineTarget('A');
      } catch (loadError) {
        if (!cancelled) {
          setError((loadError as Error).message);
          setMetrics(null);
          setEventsData(null);
        }
      } finally {
        if (!cancelled) {
          setDetailLoading(false);
        }
      }
    }

    void loadBuildDetails();
    return () => {
      cancelled = true;
    };
  }, [selectedBuild]);

  const visibleBuilds = useMemo(() => {
    return builds.filter((build) => {
      const matchesFailed = !failedOnly || build.status === 'failed';
      const keyword = search.trim().toLowerCase();
      const matchesSearch = keyword.length === 0 || build.buildId.toLowerCase().includes(keyword);
      return matchesFailed && matchesSearch;
    });
  }, [builds, failedOnly, search]);

  useEffect(() => {
    const firstVisible = visibleBuilds[0];
    if (!firstVisible) {
      return;
    }
    if (!selectedBuildId || !visibleBuilds.some((build) => build.buildId === selectedBuildId)) {
      setSelectedBuildId(firstVisible.buildId);
    }
  }, [selectedBuildId, visibleBuilds]);

  const selectedMatrixA = metrics ? buildSelectionFromRef(metrics.matrix, selectionA) : undefined;
  const selectedMatrixB = metrics ? buildSelectionFromRef(metrics.matrix, selectionB) : undefined;

  const buildSelectionA = toBuildSelection(selectedMatrixA);
  const buildSelectionB = toBuildSelection(selectedMatrixB);

  const timelineConfigA = eventsData ? getTimelineConfig(eventsData, selectionA) : undefined;
  const timelineConfigB = eventsData ? getTimelineConfig(eventsData, selectionB) : undefined;
  const timelineRef = timelineTarget === 'A' ? selectionA : selectionB;
  const timelineConfig = eventsData ? getTimelineConfig(eventsData, timelineRef) : undefined;
  const timelineMetrics = timelineTarget === 'A' ? selectedMatrixA : selectedMatrixB;
  const timelineViewData =
    timelineConfig && timelineMetrics
      ? {
          ...timelineConfig,
          ttffSec:
            typeof timelineMetrics.metrics.ttff_sec === 'number'
              ? timelineMetrics.metrics.ttff_sec
              : timelineConfig.ttffSec,
          makespanSec: timelineMetrics.metrics.makespan_sec,
        }
      : timelineConfig;

  function handleMatrixSelection(cell: MatrixCell) {
    const ref = { strategy: cell.strategy, workerCount: cell.workerCount };
    if (activeTarget === 'A') {
      setSelectionA(ref);
      setTimelineTarget('A');
    } else {
      setSelectionB(ref);
      setTimelineTarget('B');
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <SidebarIntroCard repoLabel={dataset?.repo} />
        <BuildListCard
          builds={visibleBuilds}
          selectedBuildId={selectedBuildId}
          search={search}
          failedOnly={failedOnly}
          onFailedOnlyChange={setFailedOnly}
          onSearchChange={setSearch}
          onSelectBuild={setSelectedBuildId}
        />
      </aside>

      <main className="main-content">
        {isLoading ? <div className="panel-state">Loading build index and metric summaries…</div> : null}
        {error ? <div className="panel-state error">{error}</div> : null}

        {!isLoading && metrics ? (
          <>
            <BuildSummaryCard metrics={metrics} metricKey={metricKey} onMetricChange={setMetricKey} />

            {timelineViewData ? (
              <div className="timeline-block">
                <div className="timeline-target-toolbar">
                  <span className="field-label">Timeline focus</span>
                  <div className="matrix-target-toggle">
                    <button
                      type="button"
                      className={`mini-pill ${timelineTarget === 'A' ? 'mini-pill-active mini-pill-a' : ''}`}
                      onClick={() => setTimelineTarget('A')}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      className={`mini-pill ${timelineTarget === 'B' ? 'mini-pill-active mini-pill-b' : ''}`}
                      onClick={() => setTimelineTarget('B')}
                    >
                      B
                    </button>
                  </div>
                </div>
                <TimelineCard
                  title={`${timelineTarget}: ${timelineViewData.strategy} · ${formatWorkerCountLabel(timelineViewData.workerCount)}`}
                  data={timelineViewData}
                />
              </div>
            ) : (
              <div className="panel-state error">
                Missing timeline data for the currently focused TCP strategy and worker count.
              </div>
            )}

            <section className="lower-grid">
              <OverviewMatrixCard
                matrix={metrics.matrix}
                metricKey={metricKey}
                activeTarget={activeTarget}
                onActiveTargetChange={setActiveTarget}
                selectionA={selectionA}
                selectionB={selectionB}
                onSelectCell={handleMatrixSelection}
              />
              <div className="side-stack">
                <SelectedMetricsCard
                  selectionA={buildSelectionA}
                  selectionB={buildSelectionB}
                  metricKey={metricKey}
                />
              </div>
            </section>
          </>
        ) : null}

        {!isLoading && !metrics && !error ? <div className="panel-state">No build selected.</div> : null}
        {detailLoading ? <div className="detail-loading">Loading selected build…</div> : null}
      </main>
    </div>
  );
}

function toBuildSelection(cell?: MatrixCell): BuildSelection | undefined {
  if (!cell) {
    return undefined;
  }
  return {
    ref: {
      strategy: cell.strategy,
      workerCount: cell.workerCount,
    },
    metrics: cell.metrics,
  };
}
