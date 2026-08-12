from typing import Any

from app.ml.registry import register
from app.models.job import ModelType


class SentimentPipeline:
    def __init__(self) -> None:
        from transformers import pipeline

        self._pipe = pipeline(
            "sentiment-analysis",
            model="distilbert-base-uncased-finetuned-sst-2-english",
        )

    def __call__(self, input_data: str) -> dict[str, Any]:
        result = self._pipe(input_data)[0]
        return {"label": result["label"], "score": round(float(result["score"]), 4)}


@register(ModelType.SENTIMENT)
def load_sentiment_pipeline() -> SentimentPipeline:
    return SentimentPipeline()
