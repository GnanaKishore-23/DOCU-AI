
from langchain_ollama import ChatOllama

from app.core.config import settings


llm = ChatOllama(
    model=settings.OLLAMA_MODEL,
    base_url=settings.OLLAMA_BASE_URL,
    temperature=0
)


def generate_answer(prompt: str):

    response = llm.invoke(prompt)

    return response.content


def stream_answer(prompt: str):

    for chunk in llm.stream(prompt):

        content = chunk.content

        if isinstance(content, str) and content:
            yield content
