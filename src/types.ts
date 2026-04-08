export type Outcome = 'pass' | 'fail';
export type MatrixMetricKey = 'ttff_sec' | 'makespan_sec' | 'utilization_pct';

export interface DatasetSummary {
  repo: string;
  generatedAtUtc?: string;
  strategies: string[];
  workerCounts: number[];
  notes?: {
    timeline?: string;
    units?: string;
  };
  builds: BuildListItem[];
}

export interface BuildListItem {
  buildId: string;
  timestamp: number;
  totalTests: number;
  failures: number;
  status: 'passed' | 'failed';
  hasTimeline: boolean;
  metricsPath: string;
  eventsPath: string;
}

export interface MatrixCellMetrics {
  ttff_sec?: number;
  makespan_sec: number;
  utilization_pct: number;
}

export interface MatrixCell {
  strategy: string;
  workerCount: number;
  metrics: MatrixCellMetrics;
}

export interface BuildMetricsData {
  buildId: string;
  repo: string;
  metadataLine: string;
  status: 'passed' | 'failed';
  totalTests: number;
  failures: number;
  timestamp: number;
  matrix: MatrixCell[];
  defaultMetric: MatrixMetricKey;
  initialA?: SelectionRef;
  initialB?: SelectionRef;
}

export interface TimelineEvent {
  worker: number;
  testName: string;
  startSec: number;
  endSec: number;
  outcome: Outcome;
}

export interface TimelineConfiguration {
  strategy: string;
  workerCount: number;
  makespanSec: number;
  ttffSec?: number;
  events: TimelineEvent[];
}

export interface BuildEventsData {
  buildId: string;
  configs: TimelineConfiguration[];
}

export interface SelectionRef {
  strategy: string;
  workerCount: number;
}

export interface BuildSelection {
  ref: SelectionRef;
  metrics: MatrixCellMetrics;
}
