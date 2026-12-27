
import chromadb

from app.core.config import settings
from app.services.embedding_service import generate_embeddings


# Initialize persistent ChromaDB client
client = chromadb.PersistentClient(
    path=settings.CHROMA_PATH
)

collection = client.get_or_create_collection(
    name="document_chunks",
    metadata={"hnsw:space": "cosine"}
)


def store_chunks(chunks):

    if not chunks:
        print("No chunks to store.")
        return

    texts = [
        chunk["text"]
        for chunk in chunks
    ]

    embeddings = generate_embeddings(texts)

    ids = [
        f"{chunk['document_id']}_{index}"
        for index, chunk in enumerate(chunks)
    ]

    metadatas = []

    for chunk in chunks:

        page = int(chunk.get("page", 0))

        metadata = {
            "document_id": str(chunk["document_id"]),
            "page": page,
            "location_type": str(
                chunk.get("location_type", "page")
            ),
            "location_label": str(
                chunk.get(
                    "location_label",
                    f"Page {page}"
                )
            )
        }

        metadatas.append(metadata)

    collection.upsert(
        ids=ids,
        documents=texts,
        embeddings=embeddings,
        metadatas=metadatas
    )

    print("Chunks inserted:", len(texts))
    print("ChromaDB collection count:", collection.count())


def search_chunks(query, document_ids, top_k=5):

    if not document_ids:
        return []

    query_embedding = generate_embeddings([query])[0]

    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where={
            "document_id": {
                "$in": [
                    str(document_id)
                    for document_id in document_ids
                ]
            }
        },
        include=[
            "documents",
            "metadatas",
            "distances"
        ]
    )

    matches = []

    documents = result.get("documents") or [[]]
    metadatas = result.get("metadatas") or [[]]
    distances = result.get("distances") or [[]]

    if not documents or not documents[0]:
        return matches

    for index, text in enumerate(documents[0]):

        metadata = metadatas[0][index] or {}

        matches.append({
            "text": text,
            "metadata": metadata,
            "distance": (
                distances[0][index]
                if distances and distances[0]
                else None
            )
        })

    return matches


def delete_document_vectors(document_id: int):

    collection.delete(
        where={
            "document_id": str(document_id)
        }
    )

    print(
        f"Deleted vectors for document ID: {document_id}"
    )


def get_collection_count():

    return collection.count()
