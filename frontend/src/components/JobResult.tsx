import type { Job } from "../api/jobs";

interface SentimentResult {
  [key: string]: unknown;
  label: string;
  score: number;
}

interface ImagePrediction {
  label: string;
  score: number;
}

interface ImageClassificationResult {
  [key: string]: unknown;
  predictions: ImagePrediction[];
}

function isSentimentResult(result: Record<string, unknown>): result is SentimentResult {
  return typeof result.label === "string" && typeof result.score === "number";
}

function isImageClassificationResult(result: Record<string, unknown>): result is ImageClassificationResult {
  return Array.isArray(result.predictions);
}

function ScoreBar({ pct, tone = "accent" }: { pct: number; tone?: "accent" | "positive" | "negative" }) {
  return (
    <div className="score-bar-track">
      <div className={`score-bar-fill score-bar-${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function SentimentView({ result }: { result: SentimentResult }) {
  const pct = Math.round(result.score * 100);
  const positive = result.label.toUpperCase() === "POSITIVE";
  return (
    <div className="result-block">
      <div className="result-headline">
        <span className={`result-emoji`}>{positive ? "🙂" : "🙁"}</span>
        <span className={`result-label ${positive ? "result-label-positive" : "result-label-negative"}`}>
          {result.label.charAt(0) + result.label.slice(1).toLowerCase()}
        </span>
        <span className="result-pct">{pct}%</span>
      </div>
      <ScoreBar pct={pct} tone={positive ? "positive" : "negative"} />
    </div>
  );
}

function ImageClassificationView({ result }: { result: ImageClassificationResult }) {
  const top = [...result.predictions].sort((a, b) => b.score - a.score).slice(0, 5);
  return (
    <div className="result-block">
      {top.map((prediction) => {
        const pct = Math.round(prediction.score * 100);
        return (
          <div key={prediction.label} className="result-row">
            <div className="result-row-top">
              <span className="result-row-label">{prediction.label}</span>
              <span className="result-row-pct">{pct}%</span>
            </div>
            <ScoreBar pct={pct} />
          </div>
        );
      })}
    </div>
  );
}

export function JobResult({ job }: { job: Job }) {
  if (!job.result) return null;

  if (isSentimentResult(job.result)) return <SentimentView result={job.result} />;
  if (isImageClassificationResult(job.result)) return <ImageClassificationView result={job.result} />;

  return <pre className="job-result">{JSON.stringify(job.result, null, 2)}</pre>;
}
