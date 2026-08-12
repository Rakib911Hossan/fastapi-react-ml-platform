import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { getAccessToken } from "../api/client";
import type { Job, JobListResponse } from "../api/jobs";

interface JobUpdateMessage {
  type: "job_update";
  job: Job;
}

/** Opens a WebSocket to /ws/jobs and merges live job updates into the TanStack Query cache. */
export function useJobSocket(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const token = getAccessToken();
    if (!token) return;

    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws/jobs?token=${encodeURIComponent(token)}`);

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data) as JobUpdateMessage;
      if (message.type !== "job_update") return;

      queryClient.setQueryData(["job", message.job.id], message.job);

      // Patch the job list cache in place instead of invalidating — the socket
      // message already carries the full updated job, so a refetch buys nothing
      // but round-trip latency on every pending/running/done transition.
      queryClient.setQueriesData<JobListResponse>({ queryKey: ["jobs"] }, (old) => {
        if (!old) return old;
        const exists = old.items.some((job) => job.id === message.job.id);
        return {
          ...old,
          items: exists
            ? old.items.map((job) => (job.id === message.job.id ? message.job : job))
            : old.items,
        };
      });
    };

    return () => socket.close();
  }, [enabled, queryClient]);
}
