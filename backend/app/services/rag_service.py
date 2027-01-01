import logging
from collections.abc import Generator
from typing import Any

from app.services.llm_service import generate_answer, stream_answer
from app.services.retrieval_service import retrieve_context

logger = logging.getLogger(__name__)

NOT_FOUND_MESSAGE = (
    "I could not find relevant information in the selected documents."
)


def build_rag_prompt(context: str, question: str) -> str:
    return f"""
You are an intelligent document question-answering assistant.

Answer the user's question using ONLY the supplied document context.

Rules:
1. Do not invent facts.
2. If the context does not contain the answer,
   clearly say that the information was not found.
3. Use clear and understandable language.
4. Cite sources using [Source 1], [Source 2], etc.
5. Do not create citations for sources that do not support your answer.

DOCUMENT CONTEXT:

{context}

USER QUESTION:

{question}

ANSWER:
""".strip()


def answer_question(
    question: str,
    document_ids: list[int],
    document_names: dict[int, str] | None = None,
) -> dict[str, Any]:
    """Retrieve relevant chunks and generate a complete answer."""
    context, sources = retrieve_context(
        query=question,
        document_ids=document_ids,
        document_names=document_names,
    )

    if not context:
        return {"answer": NOT_FOUND_MESSAGE, "sources": []}

    prompt = build_rag_prompt(context=context, question=question)
    answer = generate_answer(prompt)
    return {"answer": answer, "sources": sources}


def stream_answer_question(
    question: str,
    document_ids: list[int],
    document_names: dict[int, str],
) -> Generator[dict[str, Any], None, None]:
    """Retrieve relevant chunks and stream the generated answer from Ollama."""
    context, sources = retrieve_context(
        query=question,
        document_ids=document_ids,
        document_names=document_names,
    )

    if not context:
        yield {"type": "token", "content": NOT_FOUND_MESSAGE}
        yield {"type": "done"}
        return

    yield {"type": "sources", "sources": sources}

    prompt = build_rag_prompt(context=context, question=question)

    try:
        for token in stream_answer(prompt):
            if token:
                yield {"type": "token", "content": token}
        yield {"type": "done"}
    except Exception:
        logger.exception("LLM streaming error.")
        yield {
            "type": "error",
            "message": "AI generation failed. Check the backend logs for details.",
        }
