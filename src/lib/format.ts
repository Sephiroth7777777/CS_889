export function formatDateTime(value: string | number): string {
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatDuration(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  const clamped = Math.max(0, value);
  if (clamped < 60) {
    return `${formatSecondsLabel(clamped)}s`;
  }

  const rounded = Math.round(clamped);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function formatSecondsLabel(value: number): string {
  if (Math.abs(value - Math.round(value)) < 1e-6) {
    return `${Math.round(value)}`;
  }
  return value.toFixed(1).replace(/\.0$/, '');
}

export function formatPercent(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(1)}%`;
}

export function formatMetricValue(metricKey: string, value?: number): string {
  if (metricKey === 'utilization_pct') {
    return formatPercent(value);
  }
  return formatDuration(value);
}

export function formatMetricDelta(metricKey: string, aValue?: number, bValue?: number): string {
  if (typeof aValue !== 'number' || !Number.isFinite(aValue) || typeof bValue !== 'number' || !Number.isFinite(bValue)) {
    return '—';
  }
  const delta = bValue - aValue;
  if (metricKey === 'utilization_pct') {
    return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`;
  }
  return formatSignedDuration(delta);
}

export type DeltaTone = 'better' | 'worse' | 'neutral';

export function getMetricDeltaTone(metricKey: string, aValue?: number, bValue?: number): DeltaTone {
  if (typeof aValue !== 'number' || !Number.isFinite(aValue) || typeof bValue !== 'number' || !Number.isFinite(bValue)) {
    return 'neutral';
  }

  const delta = bValue - aValue;
  if (Math.abs(delta) < 1e-9) {
    return 'neutral';
  }

  if (metricKey === 'utilization_pct') {
    return delta > 0 ? 'better' : 'worse';
  }

  return delta < 0 ? 'better' : 'worse';
}

export function getMetricDeltaMeaning(metricKey: string, aValue?: number, bValue?: number): string {
  if (typeof aValue !== 'number' || !Number.isFinite(aValue) || typeof bValue !== 'number' || !Number.isFinite(bValue)) {
    return 'Unavailable';
  }

  const delta = bValue - aValue;
  if (Math.abs(delta) < 1e-9) {
    return 'No change';
  }

  if (metricKey === 'utilization_pct') {
    return delta > 0 ? 'B higher' : 'B lower';
  }

  return delta < 0 ? 'B lower' : 'B higher';
}

export function formatSignedDuration(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${formatDuration(Math.abs(value))}`;
}

export function formatSignedSeconds(value?: number): string {
  return formatSignedDuration(value);
}

export function formatWorkerShift(workerA: number, workerB: number): string {
  return `W${workerA} → W${workerB}`;
}

export function formatWorkerCountLabel(workerCount: number, pluralLabel = 'workers'): string {
  if (workerCount === 1) {
    return '1 worker';
  }
  return `${workerCount} ${pluralLabel}`;
}

export function formatWorkerCountTag(workerCount: number): string {
  return workerCount === 1 ? '1 worker' : `${workerCount} workers`;
}

const STRATEGY_DESCRIPTIONS: Record<string, string> = {
  baseline: 'Original order',
  failrate: 'Likely failures first',
  failrate_over_dur: 'Quick likely failures first',
  longest: 'Long tests first',
};

export function getStrategyDescription(strategy: string): string {
  return STRATEGY_DESCRIPTIONS[strategy] ?? humanizeStrategy(strategy);
}

function humanizeStrategy(strategy: string): string {
  return strategy
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
