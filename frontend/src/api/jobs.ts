import { apiJson } from "./client";

export type JobStatus = "pending" | "running" | "done" | "failed";
export type ModelType = "sentiment" | "image-classification";

export interface Job {
  id: string;
  model_type: ModelType;
  status: JobStatus;
  result: Record<string, unknown> | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  image_url: string | null;
}

export interface JobListResponse {
  items: Job[];
  total: number;
  limit: number;
  offset: number;
}

export async function listJobs(): Promise<JobListResponse> {
  return apiJson<JobListResponse>("/api/jobs");
}

export async function getJob(id: string): Promise<Job> {
  return apiJson<Job>(`/api/jobs/${id}`);
}

export async function submitSentimentJob(text: string): Promise<Job> {
  const form = new FormData();
  form.append("model_type", "sentiment");
  form.append("text", text);
  return apiJson<Job>("/api/jobs", { method: "POST", body: form });
}

export async function submitImageJob(file: File): Promise<Job> {
  const form = new FormData();
  form.append("model_type", "image-classification");
  form.append("image", file);
  return apiJson<Job>("/api/jobs", { method: "POST", body: form });
}
