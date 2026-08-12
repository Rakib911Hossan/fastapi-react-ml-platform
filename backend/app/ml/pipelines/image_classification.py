from pathlib import Path
from typing import Any

from app.ml.registry import register
from app.models.job import ModelType


class ImageClassificationPipeline:
    def __init__(self) -> None:
        from transformers import pipeline

        self._pipe = pipeline("image-classification", model="google/vit-base-patch16-224")

    def __call__(self, input_data: str) -> dict[str, Any]:
        from PIL import Image

        image = Image.open(Path(input_data))
        results = self._pipe(image, top_k=5)
        return {"predictions": [{"label": r["label"], "score": round(float(r["score"]), 4)} for r in results]}


@register(ModelType.IMAGE_CLASSIFICATION)
def load_image_classification_pipeline() -> ImageClassificationPipeline:
    return ImageClassificationPipeline()
