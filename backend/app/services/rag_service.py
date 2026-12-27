
from app.services.vector_service import search_chunks
from app.services.llm_service import stream_answer


def answer_question(
    question: str,
    document_ids: list[int],
    document_names: dict | None = None
):
    """
    Retrieve relevant chunks and generate an answer.

    This function returns a complete answer.
    """

    retrieved_chunks = search_chunks(
        query=question,
        document_ids=document_ids,
        top_k=5
    )

    if not retrieved_chunks:
        return {
            "answer": (
                "I could not find relevant information "
                "in the selected documents."
            ),
            "sources": []
        }

    context_parts = []
    sources = []

    for index, chunk in enumerate(retrieved_chunks):

        metadata = chunk["metadata"]

        document_id = int(metadata["document_id"])

        location_label = metadata.get(
            "location_label",
            f"Page {metadata.get('page', 0)}"
        )

        context_parts.append(
            f"""
[Source {index + 1}]
Document: {
    (document_names or {}).get(
        document_id, "Unknown document"
    )
}
Location: {location_label}

Content:
{chunk['text']}
"""
        )

        sources.append({
            "document_id": document_id,
            "filename": (document_names or {}).get(
                document_id, "Unknown document"
            ),
            "page": metadata.get("page", 0),
            "location_type": metadata.get(
                "location_type", "page"
            ),
            "location_label": location_label,
            "content": chunk["text"]
        })

    context = "\n\n".join(context_parts)

    prompt = f"""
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
"""

    # Use the normal non-streaming LLM function if needed.
    from app.services.llm_service import generate_answer

    answer = generate_answer(prompt)

    return {
        "answer": answer,
        "sources": sources
    }


def stream_answer_question(
    question: str,
    document_ids: list[int],
    document_names: dict
):
    """
    Retrieve relevant document chunks and stream
    the generated answer from Ollama.
    """

    retrieved_chunks = search_chunks(
        query=question,
        document_ids=document_ids,
        top_k=5
    )

    if not retrieved_chunks:

        yield {
            "type": "token",
            "content": (
                "I could not find relevant information "
                "in the selected documents."
            )
        }

        yield {"type": "done"}

        return

    context_parts = []
    sources = []

    for index, chunk in enumerate(retrieved_chunks):

        metadata = chunk["metadata"]

        document_id = int(metadata["document_id"])

        location_label = metadata.get(
            "location_label",
            f"Page {metadata.get('page', 0)}"
        )

        filename = document_names.get(
            document_id,
            "Unknown document"
        )

        context_parts.append(
            f"""
[Source {index + 1}]
Document: {filename}
Location: {location_label}

Content:
{chunk['text']}
"""
        )

        sources.append({
            "document_id": document_id,
            "filename": filename,
            "page": metadata.get("page", 0),
            "location_type": metadata.get(
                "location_type", "page"
            ),
            "location_label": location_label,
            "content": chunk["text"]
        })

    # Send sources before generating the answer.
    yield {
        "type": "sources",
        "sources": sources
    }

    context = "\n\n".join(context_parts)

    prompt = f"""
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
"""

    try:

        for token in stream_answer(prompt):

            if token:
                yield {
                    "type": "token",
                    "content": token
                }

        yield {"type": "done"}

    except Exception as exc:

        print("LLM streaming error:", repr(exc))

        yield {
            "type": "error",
            "message": "AI generation failed. Check the backend terminal."
        }
