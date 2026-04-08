import { Card } from './Card';

type SidebarIntroCardProps = {
  repoLabel?: string;
};

export function SidebarIntroCard({ repoLabel }: SidebarIntroCardProps) {
  return (
    <Card className="intro-card">
      <h1 className="sidebar-title">TCP Strategy Explorer</h1>
      <p className="sidebar-description">
        Compare test case prioritization policies and worker-count settings across multiple projects through a
        coordinated matrix, build timeline, and A/B comparison workflow.
        {repoLabel ? ` Current example dataset: ${repoLabel}.` : ''}
      </p>
    </Card>
  );
}
