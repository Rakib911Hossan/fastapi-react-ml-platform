import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { submitImageJob, submitSentimentJob } from "../api/jobs";
import type { ModelType } from "../api/jobs";

export function SubmitJobForm() {
  const [modelType, setModelType] = useState<ModelType>("sentiment");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      if (modelType === "sentiment") return submitSentimentJob(text);
      if (!file) throw new Error("Choose an image file first");
      return submitImageJob(file);
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="card">
      <form onSubmit={handleSubmit}>
        <div className="radio-row">
          <label>
            <input
              type="radio"
              checked={modelType === "sentiment"}
              onChange={() => setModelType("sentiment")}
            />
            Sentiment (text)
          </label>
          <label>
            <input
              type="radio"
              checked={modelType === "image-classification"}
              onChange={() => setModelType("image-classification")}
            />
            Image classification
          </label>
        </div>

        {modelType === "sentiment" ? (
          <textarea
            className="field"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter text to analyze"
            rows={3}
          />
        ) : (
          <input
            className="field"
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        )}

        <button type="submit" className="btn btn-primary" disabled={mutation.isPending} style={{ marginTop: 14 }}>
          {mutation.isPending ? "Submitting..." : "Submit job"}
        </button>
        {mutation.isError && <div className="error-text">{(mutation.error as Error).message}</div>}
      </form>
    </div>
  );
}
