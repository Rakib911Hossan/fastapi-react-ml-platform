import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { listJobs } from "../api/jobs";
import { JobCard } from "../components/JobCard";
import { StatsStrip } from "../components/StatsStrip";
import { SubmitJobForm } from "../components/SubmitJobForm";
import { useAuth } from "../hooks/useAuth";
import { useJobSocket } from "../hooks/useJobSocket";

export function DashboardPage() {
  const { logout, user } = useAuth();
  useJobSocket(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["jobs"],
    queryFn: listJobs,
  });

  return (
    <div className="container">
      <div className="topbar">
        <div className="brand">
          <span className="brand-mark">✦</span>
          <h1 style={{ fontSize: "1.25rem" }}>ML Inference Platform</h1>
        </div>
        <div className="topbar-user">
          <span className="muted-text">{user?.email}</span>
          <button onClick={logout} className="btn btn-secondary">
            Log out
          </button>
        </div>
      </div>

      {data && <StatsStrip jobs={data.items} total={data.total} />}

      <SubmitJobForm />

      <h2 className="section-title">Job history</h2>
      {isLoading && <p className="muted-text">Loading...</p>}
      {error && <div className="error-text">{(error as Error).message}</div>}
      {data?.items.map((job) => (
        <Link key={job.id} to={`/jobs/${job.id}`} className="card-clickable">
          <JobCard job={job} />
        </Link>
      ))}
      {data && data.items.length === 0 && <div className="empty-state">No jobs yet — submit one above.</div>}
    </div>
  );
}
