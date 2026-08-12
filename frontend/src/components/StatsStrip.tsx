import type { Job, JobStatus } from "../api/jobs";

const STATUS_ORDER: JobStatus[] = ["done", "running", "pending", "failed"];
const STATUS_COLOR: Record<JobStatus, string> = {
  pending: "#94a3b8",
  running: "#7c6cf6",
  done: "#34d399",
  failed: "#f87171",
};
const STATUS_LABEL: Record<JobStatus, string> = {
  pending: "Pending",
  running: "Running",
  done: "Done",
  failed: "Failed",
};

function formatDuration(seconds: number): string {
  if (seconds < 1) return "<1s";
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  return `${Math.round(seconds / 60)}m`;
}

function StatusBreakdownBar({ jobs }: { jobs: Job[] }) {
  const counts = STATUS_ORDER.map((status) => ({
    status,
    count: jobs.filter((job) => job.status === status).length,
  })).filter((entry) => entry.count > 0);

  if (counts.length === 0) return null;

  return (
    <div className="mini-viz">
      <div className="stacked-bar" role="img" aria-label="Job status breakdown">
        {counts.map(({ status, count }) => (
          <div
            key={status}
            className="stacked-bar-segment"
            style={{ flexGrow: count, backgroundColor: STATUS_COLOR[status] }}
            title={`${STATUS_LABEL[status]}: ${count}`}
          />
        ))}
      </div>
      <div className="mini-legend">
        {counts.map(({ status, count }) => (
          <span key={status} className="mini-legend-item">
            <span className="mini-legend-dot" style={{ backgroundColor: STATUS_COLOR[status] }} />
            {STATUS_LABEL[status]} {count}
          </span>
        ))}
      </div>
    </div>
  );
}

function SuccessMeter({ pct }: { pct: number }) {
  return (
    <div className="mini-viz">
      <div className="meter-track" role="img" aria-label={`Success rate ${pct}%`}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Sparkline({ durations }: { durations: number[] }) {
  if (durations.length < 2) return null;

  const points = durations.slice(-12);
  const width = 100;
  const height = 28;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;

  const coords = points.map((value, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 6) - 3;
    return [x, y] as const;
  });

  const path = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <div className="mini-viz">
      <svg viewBox={`0 0 ${width} ${height}`} className="sparkline" preserveAspectRatio="none" role="img" aria-label="Recent job duration trend">
        <path d={path} fill="none" stroke="var(--border-hover)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={lastX} cy={lastY} r="3" fill="var(--accent-2)">
          <title>{formatDuration(points[points.length - 1])}</title>
        </circle>
      </svg>
    </div>
  );
}

export function StatsStrip({ jobs, total }: { jobs: Job[]; total: number }) {
  const finished = jobs.filter((job) => job.status === "done" || job.status === "failed");
  const successRate =
    finished.length === 0 ? null : Math.round((jobs.filter((j) => j.status === "done").length / finished.length) * 100);

  const doneJobs = jobs
    .filter((job) => job.status === "done" && job.completed_at)
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const durations = doneJobs.map((job) => (new Date(job.completed_at!).getTime() - new Date(job.created_at).getTime()) / 1000);
  const avgSeconds = durations.length === 0 ? null : durations.reduce((sum, s) => sum + s, 0) / durations.length;

  return (
    <div className="stats-strip">
      <div className="stat-card">
        <div className="stat-value">{total}</div>
        <div className="stat-label">Total jobs</div>
        <StatusBreakdownBar jobs={jobs} />
      </div>
      <div className="stat-card">
        <div className="stat-value">{successRate === null ? "—" : `${successRate}%`}</div>
        <div className="stat-label">Success rate</div>
        {successRate !== null && <SuccessMeter pct={successRate} />}
      </div>
      <div className="stat-card">
        <div className="stat-value">{avgSeconds === null ? "—" : formatDuration(avgSeconds)}</div>
        <div className="stat-label">Avg. time</div>
        <Sparkline durations={durations} />
      </div>
    </div>
  );
}
