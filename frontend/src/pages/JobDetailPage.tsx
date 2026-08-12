import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { getJob } from "../api/jobs";
import { JobCard } from "../components/JobCard";
import { useJobSocket } from "../hooks/useJobSocket";

export function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  useJobSocket(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => getJob(jobId as string),
    enabled: Boolean(jobId),
  });

  return (
    <div className="container">
      <Link to="/" className="back-link">
        ← Back to dashboard
      </Link>
      <h1 style={{ marginBottom: 16 }}>Job detail</h1>
      {isLoading && <p className="muted-text">Loading...</p>}
      {error && <div className="error-text">{(error as Error).message}</div>}
      {data && <JobCard job={data} />}
    </div>
  );
}
