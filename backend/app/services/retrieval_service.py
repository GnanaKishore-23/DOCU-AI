from typing import Any

from app.core.config import get_settings
from app.services.vector_service import search_chunks


def retrieve_context(
    query: str,
    document_ids: list[int],
    document_names: dict[int, str] | None = None,
    top_k: int | None = None,
) -> tuple[str, list[dict[str, Any]]]:
    """Retrieve relevant chunks and format them into prompt context + citation metadata."""
    cleaned_query = query.strip()
    if not cleaned_query or not document_ids:
        return "", []

    current_settings = get_settings()
    effective_top_k = current_settings.TOP_K if top_k is None else top_k

    retrieved_chunks = search_chunks(
        query=cleaned_query,
        document_ids=document_ids,
        top_k=effective_top_k,
        max_distance=current_settings.MAX_DISTANCE,
    )

    if not retrieved_chunks:
        return "", []

    names = document_names or {}
    context_parts: list[str] = []
    sources: list[dict[str, Any]] = []

    for index, chunk in enumerate(retrieved_chunks, start=1):
        metadata = chunk["metadata"]
        document_id = int(metadata["document_id"])
        page = metadata.get("page", 0)
        location_label = metadata.get("location_label", f"Page {page}")
        filename = names.get(document_id, "Unknown document")

        context_parts.append(
            f"[Source {index}]\n"
            f"Document: {filename}\n"
            f"Location: {location_label}\n\n"
            f"Content:\n{chunk['text']}"
        )

        sources.append(
            {
                "document_id": document_id,
                "filename": filename,
                "page": page,
                "location_type": metadata.get("location_type", "page"),
                "location_label": location_label,
                "content": chunk["text"],
                "distance": chunk.get("distance"),
            }
        )

    return "\n\n".join(context_parts), sources
