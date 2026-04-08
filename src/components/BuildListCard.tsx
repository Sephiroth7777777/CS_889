import { Card } from './Card';
import { formatDateTime } from '../lib/format';
import type { BuildListItem } from '../types';

type BuildListCardProps = {
  builds: BuildListItem[];
  selectedBuildId: string | null;
  search: string;
  failedOnly: boolean;
  onFailedOnlyChange: (next: boolean) => void;
  onSearchChange: (value: string) => void;
  onSelectBuild: (buildId: string) => void;
};

export function BuildListCard({
  builds,
  selectedBuildId,
  search,
  failedOnly,
  onFailedOnlyChange,
  onSearchChange,
  onSelectBuild,
}: BuildListCardProps) {
  const failedCount = builds.filter((build) => build.status === 'failed').length;

  return (
    <Card title="Builds" subtitle="Search and filter timeline-compatible builds in one place.">
      <div className="build-list-controls">
        <div className="build-filter-row">
          <span className="build-filter-label">Failed builds only</span>
          <button
            type="button"
            className={`toggle ${failedOnly ? 'toggle-on' : ''}`}
            onClick={() => onFailedOnlyChange(!failedOnly)}
            aria-pressed={failedOnly}
            aria-label="Toggle failed builds only"
          >
            <span className="toggle-knob" />
          </button>
        </div>
        <input
          className="search-input"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search build id"
          aria-label="Search build id"
        />
        <div className="meta-row">
          <span>{builds.length} visible</span>
          <span>{failedCount} failed</span>
        </div>
      </div>
      <div className="build-list-scroll">
        {builds.map((build) => {
          const isSelected = build.buildId === selectedBuildId;
          return (
            <button
              key={build.buildId}
              type="button"
              className={`build-item ${isSelected ? 'build-item-selected' : ''}`}
              onClick={() => onSelectBuild(build.buildId)}
            >
              <div className="build-item-head">
                <strong>{build.buildId}</strong>
                <span className={`status-chip ${build.status}`}>{build.status}</span>
              </div>
              <div className="build-item-time">{formatDateTime(build.timestamp)}</div>
              <div className="build-item-metrics">
                <span>{build.totalTests} tests</span>
                <span>{build.failures} failures</span>
              </div>
            </button>
          );
        })}
        {builds.length === 0 ? <div className="empty-state small">No builds match the current filter.</div> : null}
      </div>
    </Card>
  );
}
