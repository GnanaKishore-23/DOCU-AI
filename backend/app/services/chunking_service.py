from typing import Any

from app.core.config import get_settings


def _find_split_point(text: str, start: int, end: int) -> int:
    """Prefer breaking on a paragraph, line, or word boundary near `end`."""
    if end >= len(text):
        return len(text)

    window_start = start + max(1, (end - start) // 2)
    for delimiter in ("\n\n", "\n", " "):
        boundary = text.rfind(delimiter, window_start, end)
        if boundary != -1:
            return boundary + len(delimiter)

    return end


def create_chunks(
    pages: list[dict[str, Any]],
    document_id: int,
    chunk_size: int | None = None,
    overlap: int | None = None,
) -> list[dict[str, Any]]:
    current_settings = get_settings()
    effective_chunk_size = current_settings.CHUNK_SIZE if chunk_size is None else chunk_size
    effective_overlap = current_settings.CHUNK_OVERLAP if overlap is None else overlap

    if effective_chunk_size <= 0:
        raise ValueError("CHUNK_SIZE must be greater than zero.")

    if effective_overlap < 0 or effective_overlap >= effective_chunk_size:
        raise ValueError(
            "CHUNK_OVERLAP must be non-negative and smaller than CHUNK_SIZE."
        )

    chunks: list[dict[str, Any]] = []

    for page_data in pages:
        text = page_data["text"]
        start = 0

        while start < len(text):
            raw_end = min(len(text), start + effective_chunk_size)
            end = _find_split_point(text, start, raw_end)
            chunk_text = text[start:end].strip()

            if chunk_text:
                chunks.append(
                    {
                        "text": chunk_text,
                        "page": page_data["page"],
                        "document_id": document_id,
                        "location_type": page_data.get("location_type", "page"),
                        "location_label": page_data.get(
                            "location_label",
                            f"Page {page_data['page']}",
                        ),
                    }
                )

            if end >= len(text):
                break

            next_start = max(start + 1, end - effective_overlap)
            start = next_start

    return chunks
