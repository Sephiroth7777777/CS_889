import type {
  BuildEventsData,
  BuildListItem,
  BuildMetricsData,
  DatasetSummary,
  MatrixCell,
  MatrixMetricKey,
  SelectionRef,
  TimelineConfiguration,
  TimelineEvent,
} from '../types';

const STATIC_DATA_ROOT = '/data/apache-sling';
const DEV_DATA_ROOT = '/__dataset__/apache-sling';
const DATA_ROOT = import.meta.env.DEV ? DEV_DATA_ROOT : STATIC_DATA_ROOT;
const INDEX_PATH = `${DATA_ROOT}/index.json`;
const BUILD_SUMMARIES_PATH = `${DATA_ROOT}/build_summaries.json`;

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asArray(value: unknown, message: string): unknown[] {
  invariant(Array.isArray(value), message);
  return value;
}

function readString(record: Record<string, unknown>, keys: string[], label: string): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  throw new Error(`Missing required string field for ${label}. Checked: ${keys.join(', ')}`);
}

function readOptionalString(record: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return undefined;
}

function readNumber(record: Record<string, unknown>, keys: string[], label: string): number {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  throw new Error(`Missing required numeric field for ${label}. Checked: ${keys.join(', ')}`);
}

function readOptionalNumber(record: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

function readBoolean(record: Record<string, unknown>, keys: string[], fallback = false): boolean {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'boolean') {
      return value;
    }
  }
  return fallback;
}

function readSelectionRef(value: unknown): SelectionRef | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  try {
    return {
      strategy: readString(value, ['strategy', 'row', 'label'], 'selection.strategy'),
      workerCount: readNumber(value, ['workerCount', 'workers', 'column'], 'selection.workerCount'),
    };
  } catch {
    return undefined;
  }
}

function normalizeMatrixCell(value: unknown): MatrixCell {
  invariant(isRecord(value), 'Each matrix cell must be an object.');
  const metricsRecord = isRecord(value.metrics) ? value.metrics : value;
  return {
    strategy: readString(value, ['strategy', 'row', 'label'], 'matrix.strategy'),
    workerCount: readNumber(value, ['workerCount', 'workers', 'column'], 'matrix.workerCount'),
    metrics: {
      ttff_sec: readOptionalNumber(metricsRecord, ['ttff_sec', 'ttffSec', 'ttff']),
      makespan_sec: readNumber(metricsRecord, ['makespan_sec', 'makespanSec', 'makespan'], 'matrix.makespan_sec'),
      utilization_pct: normalizeUtilization(
        readNumber(metricsRecord, ['utilization_pct', 'utilizationPct', 'utilization'], 'matrix.utilization_pct'),
      ),
    },
  };
}

function normalizeEvent(value: unknown): TimelineEvent {
  invariant(isRecord(value), 'Each timeline event must be an object.');
  const startSec = readNumber(value, ['startSec', 'start_sec', 'start'], 'events.startSec');
  const endSec = readNumber(value, ['endSec', 'end_sec', 'end'], 'events.endSec');
  const failFlag = readOptionalNumber(value, ['is_fail', 'failed', 'isFailed']);
  const rawOutcome = readOptionalString(value, ['outcome', 'status', 'result']);
  const outcome = rawOutcome
    ? rawOutcome.toLowerCase().includes('fail')
      ? 'fail'
      : 'pass'
    : failFlag && failFlag > 0
      ? 'fail'
      : 'pass';

  return {
    worker: readNumber(value, ['worker', 'workerId', 'worker_id', 'lane', 'worker_id'], 'events.worker'),
    testName: readString(value, ['testName', 'name', 'test', 'test_id'], 'events.testName'),
    startSec,
    endSec,
    outcome,
  };
}

function normalizeUtilization(value: number): number {
  if (value <= 1) {
    return value * 100;
  }
  return value;
}

function resolveDataPath(path: string | null | undefined, fallback: string): string {
  if (typeof path === 'string' && path.trim().length > 0) {
    if (/^https?:\/\//.test(path)) {
      return path;
    }
    if (path.startsWith('/')) {
      return path;
    }
    return `${DATA_ROOT}/${path.replace(/^\.\//, '')}`;
  }
  return fallback;
}

async function readJsonResponse(response: Response, path: string): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();

  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}: ${response.status} ${response.statusText}`);
  }

  if (!contentType.includes('application/json')) {
    throw new Error(
      `Expected JSON from ${path}, got ${contentType || 'unknown content-type'}. ` +
        `Response starts with: ${text.slice(0, 120)}`,
    );
  }

  return JSON.parse(text) as unknown;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path, {
    cache: import.meta.env.DEV ? 'no-store' : 'default',
    headers: {
      Accept: 'application/json',
    },
  });
  return readJsonResponse(response, path);
}

async function fetchJsonOptional(path: string): Promise<unknown | undefined> {
  const response = await fetch(path, {
    cache: import.meta.env.DEV ? 'no-store' : 'default',
    headers: {
      Accept: 'application/json',
    },
  });
  if (response.status === 404) {
    return undefined;
  }
  return readJsonResponse(response, path);
}

function buildMatrixFromNestedMetrics(metricsRecord: Record<string, unknown>): MatrixCell[] {
  const matrix: MatrixCell[] = [];
  for (const [strategy, workerMap] of Object.entries(metricsRecord)) {
    if (!isRecord(workerMap)) {
      continue;
    }
    for (const [workerKey, metricValues] of Object.entries(workerMap)) {
      invariant(isRecord(metricValues), `Metrics for ${strategy}/${workerKey} must be an object.`);
      matrix.push(
        normalizeMatrixCell({
          strategy,
          workerCount: Number(workerKey),
          metrics: metricValues,
        }),
      );
    }
  }
  return matrix.sort((left, right) => {
    if (left.strategy !== right.strategy) {
      return left.strategy.localeCompare(right.strategy);
    }
    return left.workerCount - right.workerCount;
  });
}

function buildConfigsFromNestedEvents(eventsRecord: Record<string, unknown>): TimelineConfiguration[] {
  const configs: TimelineConfiguration[] = [];
  for (const [strategy, workerMap] of Object.entries(eventsRecord)) {
    if (!isRecord(workerMap)) {
      continue;
    }
    for (const [workerKey, eventList] of Object.entries(workerMap)) {
      const eventsArray = asArray(eventList, `Events for ${strategy}/${workerKey} must be an array.`);
      const events = eventsArray.map(normalizeEvent);
      const makespanSec = events.reduce((maxValue, event) => Math.max(maxValue, event.endSec), 0);
      const firstFailure = events
        .filter((event) => event.outcome === 'fail')
        .reduce<number | undefined>((best, event) => {
          if (typeof best !== 'number') {
            return event.endSec;
          }
          return Math.min(best, event.endSec);
        }, undefined);
      configs.push({
        strategy,
        workerCount: Number(workerKey),
        makespanSec,
        ttffSec: firstFailure,
        events,
      });
    }
  }
  return configs.sort((left, right) => {
    if (left.strategy !== right.strategy) {
      return left.strategy.localeCompare(right.strategy);
    }
    return left.workerCount - right.workerCount;
  });
}

function chooseInitialSelection(matrix: MatrixCell[], preferredStrategyIndex: number): SelectionRef | undefined {
  if (matrix.length === 0) {
    return undefined;
  }
  const strategies = Array.from(new Set(matrix.map((cell) => cell.strategy)));
  const workerCounts = Array.from(new Set(matrix.map((cell) => cell.workerCount))).sort((a, b) => a - b);
  const preferredStrategy = strategies[Math.min(preferredStrategyIndex, Math.max(strategies.length - 1, 0))];
  const preferredWorkerCount = workerCounts[Math.max(workerCounts.length - 1, 0)];
  const preferredCell = matrix.find(
    (cell) => cell.strategy === preferredStrategy && cell.workerCount === preferredWorkerCount,
  );
  if (preferredCell) {
    return {
      strategy: preferredCell.strategy,
      workerCount: preferredCell.workerCount,
    };
  }
  const fallbackCell = matrix[0];
  invariant(fallbackCell, 'Matrix must contain at least one cell.');
  return {
    strategy: fallbackCell.strategy,
    workerCount: fallbackCell.workerCount,
  };
}

type BuildSummaryEntry = {
  totalTests: number;
  failures: number;
  status: 'passed' | 'failed';
};

function readBuildSummaryMap(raw: unknown): Record<string, BuildSummaryEntry> {
  if (!isRecord(raw)) {
    return {};
  }
  const source = isRecord(raw.builds) ? raw.builds : raw;
  const result: Record<string, BuildSummaryEntry> = {};

  for (const [buildId, summary] of Object.entries(source)) {
    if (!isRecord(summary)) {
      continue;
    }
    const totalTests = readOptionalNumber(summary, ['totalTests', 'total_tests', 'n_tests']) ?? 0;
    const failures = readOptionalNumber(summary, ['failures', 'failed_tests', 'n_failed']) ?? 0;
    const rawStatus = readOptionalString(summary, ['status']);
    const status = rawStatus === 'failed' || failures > 0 ? 'failed' : 'passed';
    result[buildId] = {
      totalTests,
      failures,
      status,
    };
  }

  return result;
}

export async function loadIndex(): Promise<DatasetSummary> {
  const [raw, summariesRaw] = await Promise.all([fetchJson(INDEX_PATH), fetchJsonOptional(BUILD_SUMMARIES_PATH)]);
  invariant(isRecord(raw), 'index.json must be a JSON object.');
  const buildSummaries = readBuildSummaryMap(summariesRaw);

  const buildsRaw = raw.builds ?? raw.items ?? raw.entries;
  const builds = asArray(buildsRaw, 'index.json must contain an array in builds/items/entries.');

  const timelineCompatibleBuilds = builds
    .map((item) => {
      invariant(isRecord(item), 'Each build entry in index.json must be an object.');
      const buildId = readString(item, ['buildId', 'build_id', 'id'], 'buildId');
      const hasTimeline = readBoolean(item, ['has_events', 'hasTimeline', 'has_timeline'], false);
      if (!hasTimeline) {
        return undefined;
      }
      const summary = buildSummaries[buildId];
      return {
        buildId,
        timestamp: readNumber(item, ['started_at_ts', 'timestamp', 'ts'], 'started_at_ts'),
        totalTests: summary?.totalTests ?? 0,
        failures: summary?.failures ?? 0,
        status: summary?.status ?? 'passed',
        hasTimeline,
        metricsPath: resolveDataPath(
          readOptionalString(item, ['metrics_path', 'metricsPath']),
          `${DATA_ROOT}/metrics/${buildId}.json`,
        ),
        eventsPath: resolveDataPath(
          readOptionalString(item, ['events_path', 'eventsPath']),
          `${DATA_ROOT}/events/${buildId}.json`,
        ),
      } satisfies BuildListItem;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    repo: readString(raw, ['repo', 'repository', 'project'], 'repo'),
    generatedAtUtc: readOptionalString(raw, ['generated_at_utc', 'generatedAtUtc']),
    strategies: asArray(raw.strategies ?? [], 'index.strategies must be an array if present.').map(String),
    workerCounts: asArray(raw.worker_counts ?? raw.workerCounts ?? [], 'index.worker_counts must be an array if present.')
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value)),
    notes: isRecord(raw.notes)
      ? {
          timeline: readOptionalString(raw.notes, ['timeline']),
          units: readOptionalString(raw.notes, ['units']),
        }
      : undefined,
    builds: timelineCompatibleBuilds,
  };
}

export async function loadMetrics(path: string): Promise<BuildMetricsData> {
  const raw = await fetchJson(path);
  invariant(isRecord(raw), 'Metrics JSON must be a JSON object.');

  const nestedMetrics = raw.metrics;
  invariant(isRecord(nestedMetrics), 'Metrics JSON must contain a metrics object.');
  const matrix = buildMatrixFromNestedMetrics(nestedMetrics);
  invariant(matrix.length > 0, 'Metrics matrix cannot be empty.');

  const referenceCell = matrix[0];
  invariant(referenceCell, 'Metrics matrix cannot be empty.');
  const workerMetrics = ((nestedMetrics[referenceCell.strategy] as Record<string, unknown>)[
    String(referenceCell.workerCount)
  ] ?? {}) as Record<string, unknown>;
  const totalTests = readNumber(workerMetrics, ['n_tests', 'totalTests', 'tests'], 'n_tests');
  const failures = readNumber(workerMetrics, ['n_failed', 'failures', 'failed_tests'], 'n_failed');
  const strategies = Array.from(new Set(matrix.map((cell) => cell.strategy)));
  const workerCounts = Array.from(new Set(matrix.map((cell) => cell.workerCount))).sort((a, b) => a - b);
  const repo = readString(raw, ['repo', 'repository', 'project'], 'repo');
  const timestamp = readNumber(raw, ['started_at_ts', 'timestamp', 'ts'], 'started_at_ts');

  return {
    buildId: readString(raw, ['buildId', 'build_id', 'id'], 'buildId'),
    repo,
    metadataLine: `${repo} · ${strategies.length} strategies · ${workerCounts.length} worker settings`,
    status: failures > 0 ? 'failed' : 'passed',
    totalTests,
    failures,
    timestamp,
    matrix,
    defaultMetric: 'makespan_sec',
    initialA: chooseInitialSelection(matrix, 0),
    initialB: chooseInitialSelection(matrix, 1),
  };
}

export async function loadEvents(path: string): Promise<BuildEventsData> {
  const raw = await fetchJson(path);
  invariant(isRecord(raw), 'Events JSON must be a JSON object.');

  const nestedEvents = raw.events;
  invariant(isRecord(nestedEvents), 'Events JSON must contain an events object.');
  const configs = buildConfigsFromNestedEvents(nestedEvents);
  invariant(configs.length > 0, 'Events configs array cannot be empty.');

  return {
    buildId: readString(raw, ['buildId', 'build_id', 'id'], 'buildId'),
    configs,
  };
}

export function getTimelineConfig(
  data: BuildEventsData,
  ref: SelectionRef | undefined,
): TimelineConfiguration | undefined {
  if (!ref) {
    return data.configs[0];
  }
  return data.configs.find(
    (config) => config.strategy === ref.strategy && config.workerCount === ref.workerCount,
  );
}

export function getMetricValue(cell: MatrixCell, metricKey: MatrixMetricKey): number | undefined {
  return cell.metrics[metricKey];
}

export function buildSelectionFromRef(
  matrix: MatrixCell[],
  ref: SelectionRef | undefined,
): MatrixCell | undefined {
  if (!ref) {
    return undefined;
  }
  return matrix.find((cell) => cell.strategy === ref.strategy && cell.workerCount === ref.workerCount);
}
