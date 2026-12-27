
from app.core.config import settings


def create_chunks(pages, document_id):

    chunks = []

    chunk_size = settings.CHUNK_SIZE
    overlap = settings.CHUNK_OVERLAP

    if chunk_size <= 0:
        raise ValueError("CHUNK_SIZE must be greater than zero.")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "CHUNK_OVERLAP must be non-negative and smaller than CHUNK_SIZE."
        )

    for page_data in pages:

        text = page_data["text"]

        start = 0

        while start < len(text):

            end = start + chunk_size
            chunk_text = text[start:end]

            if chunk_text.strip():

                chunks.append({
                    "text": chunk_text,
                    "page": page_data["page"],
                    "document_id": document_id,
                    "location_type": page_data.get(
                        "location_type", "page"
                    ),
                    "location_label": page_data.get(
                        "location_label",
                        f"Page {page_data['page']}"
                    )
                })

            if end >= len(text):
                break

            start = end - overlap

    return chunks
