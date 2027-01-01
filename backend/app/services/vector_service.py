import logging
from functools import lru_cache
from typing import Any

import chromadb

from app.core.config import get_settings
from app.services.embedding_service import generate_embeddings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_chroma_client() -> chromadb.ClientAPI:
    return chromadb.PersistentClient(path=get_settings().CHROMA_PATH)


def get_collection():
    return get_chroma_client().get_or_create_collection(
        name="document_chunks",
        metadata={"hnsw:space": "cosine"},
    )


def store_chunks(chunks: list[dict[str, Any]]) -> None:
    if not chunks:
        logger.warning("No chunks to store.")
        return

    collection = get_collection()

    # Clear existing vectors per document so re-ingestion never leaves stale tail chunks.
    document_ids = {int(chunk["document_id"]) for chunk in chunks}
    for doc_id in document_ids:
        delete_document_vectors(doc_id)

    texts = [chunk["text"] for chunk in chunks]
    embeddings = generate_embeddings(texts)
    ids = [
        f"{chunk['document_id']}_{index}"
        for index, chunk in enumerate(chunks)
    ]

    metadatas: list[dict[str, Any]] = []
    for chunk in chunks:
        page = int(chunk.get("page", 0))
        metadatas.append(
            {
                "document_id": str(chunk["document_id"]),
                "page": page,
                "location_type": str(chunk.get("location_type", "page")),
                "location_label": str(chunk.get("location_label", f"Page {page}")),
            }
        )

    collection.upsert(
        ids=ids,
        documents=texts,
        embeddings=embeddings,
        metadatas=metadatas,
    )

    logger.info(
        "Stored %d chunks across %d document(s). Collection count: %d",
        len(texts),
        len(document_ids),
        collection.count(),
    )


def search_chunks(
    query: str,
    document_ids: list[int],
    top_k: int | None = None,
    max_distance: float | None = None,
) -> list[dict[str, Any]]:
    if not document_ids or not query.strip():
        return []

    current_settings = get_settings()
    effective_top_k = current_settings.TOP_K if top_k is None else top_k
    effective_max_distance = (
        current_settings.MAX_DISTANCE if max_distance is None else max_distance
    )

    collection = get_collection()
    query_embedding = generate_embeddings([query])[0]

    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=effective_top_k,
        where={
            "document_id": {
                "$in": [str(document_id) for document_id in document_ids]
            }
        },
        include=["documents", "metadatas", "distances"],
    )

    documents = result.get("documents") or [[]]
    metadatas = result.get("metadatas") or [[]]
    distances = result.get("distances") or [[]]

    if not documents or not documents[0]:
        return []

    all_matches: list[dict[str, Any]] = []
    filtered_matches: list[dict[str, Any]] = []
    for index, text in enumerate(documents[0]):
        metadata = metadatas[0][index] or {}
        distance = (
            distances[0][index]
            if distances and distances[0] and index < len(distances[0])
            else None
        )

        match = {
            "text": text,
            "metadata": metadata,
            "distance": distance,
        }
        all_matches.append(match)

        if (
            effective_max_distance is None
            or distance is None
            or distance <= effective_max_distance
        ):
            filtered_matches.append(match)

    if filtered_matches:
        return filtered_matches

    if all_matches:
        min_distance = min(
            (m["distance"] for m in all_matches if m["distance"] is not None),
            default=None,
        )
        logger.info(
            "All %d chunks exceeded MAX_DISTANCE=%s (closest distance=%s); "
            "returning top matches as fallback.",
            len(all_matches),
            effective_max_distance,
            min_distance,
        )
        return all_matches

    return []


def delete_document_vectors(document_id: int) -> None:
    collection = get_collection()
    collection.delete(where={"document_id": str(document_id)})
    logger.info("Deleted vectors for document ID: %d", document_id)


def get_collection_count() -> int:
    return get_collection().count()
