import type { JobStatus } from "../api/jobs";

const COLORS: Record<JobStatus, string> = {
  pending: "#94a3b8",
  running: "#4f46e5",
  done: "#16a34a",
  failed: "#ef4444",
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return (
    <span className="badge" style={{ backgroundColor: COLORS[status] }}>
      {status === "running" && <span className="badge-spinner" />}
      {status === "pending" && <span className="badge-dot badge-dot-pulse" />}
      {status}
    </span>
  );
}
