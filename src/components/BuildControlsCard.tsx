import { Card } from './Card';

type BuildControlsCardProps = {
  failedOnly: boolean;
  onFailedOnlyChange: (next: boolean) => void;
};

export function BuildControlsCard({ failedOnly, onFailedOnlyChange }: BuildControlsCardProps) {
  return (
    <Card title="Build-level controls" subtitle="Filter which timeline-compatible builds stay visible.">
      <label className="toggle-row">
        <span>Failed builds only</span>
        <button
          type="button"
          className={`toggle ${failedOnly ? 'toggle-on' : ''}`}
          onClick={() => onFailedOnlyChange(!failedOnly)}
          aria-pressed={failedOnly}
        >
          <span className="toggle-knob" />
        </button>
      </label>
    </Card>
  );
}
