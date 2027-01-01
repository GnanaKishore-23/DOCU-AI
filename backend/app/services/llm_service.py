from collections.abc import Generator
from functools import lru_cache

from langchain_ollama import ChatOllama

from app.core.config import get_settings


@lru_cache(maxsize=1)
def get_llm() -> ChatOllama:
    current_settings = get_settings()
    return ChatOllama(
        model=current_settings.OLLAMA_MODEL,
        base_url=current_settings.OLLAMA_BASE_URL,
        temperature=0,
    )


def generate_answer(prompt: str) -> str:
    response = get_llm().invoke(prompt)
    return response.content if isinstance(response.content, str) else str(response.content)


def stream_answer(prompt: str) -> Generator[str, None, None]:
    for chunk in get_llm().stream(prompt):
        content = chunk.content
        if isinstance(content, str) and content:
            yield content
