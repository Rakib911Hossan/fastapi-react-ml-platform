import type { Job } from "../api/jobs";
import { JobResult } from "./JobResult";
import { JobStatusBadge } from "./JobStatusBadge";

export function JobCard({ job }: { job: Job }) {
  const showThumbnail = job.model_type === "image-classification" && job.image_url;

  return (
    <div className="card">
      <div className="job-card-body">
        {showThumbnail && (
          <img src={job.image_url ?? undefined} alt="" className="job-thumbnail" loading="lazy" />
        )}
        <div className="job-card-main">
          <div className="job-card-header">
            <span className="job-model-type">{job.model_type.replace("-", " ")}</span>
            <JobStatusBadge status={job.status} />
          </div>
          <div className="job-timestamp">{new Date(job.created_at).toLocaleString()}</div>
          <JobResult job={job} />
          {job.error && <div className="error-text">{job.error}</div>}
        </div>
      </div>
    </div>
  );
}
