from collections.abc import Callable
from functools import lru_cache
from typing import Any, Protocol

from app.models.job import ModelType


class Pipeline(Protocol):
    def __call__(self, input_data: Any) -> dict[str, Any]: ...


_LOADERS: dict[ModelType, Callable[[], Pipeline]] = {}


def register(model_type: ModelType) -> Callable[[Callable[[], Pipeline]], Callable[[], Pipeline]]:
    def decorator(loader: Callable[[], Pipeline]) -> Callable[[], Pipeline]:
        _LOADERS[model_type] = loader
        return loader

    return decorator


@lru_cache(maxsize=None)
def _load_cached(model_type: ModelType) -> Pipeline:
    loader = _LOADERS.get(model_type)
    if loader is None:
        raise ValueError(f"No pipeline registered for model type {model_type}")
    return loader()


def get_pipeline(model_type: ModelType) -> Pipeline:
    """Lazily loads and caches the Hugging Face pipeline for a model type.

    Loading happens on first use (not at import time) so app startup stays fast
    and only the models actually requested get pulled into memory.
    """
    return _load_cached(model_type)


# Importing the pipeline modules triggers their @register decorators.
from app.ml.pipelines import image_classification, sentiment  # noqa: E402,F401
