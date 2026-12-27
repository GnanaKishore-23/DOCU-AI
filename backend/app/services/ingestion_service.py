
from app.services.document_service import extract_document
from app.services.chunking_service import create_chunks
from app.services.vector_service import store_chunks


def ingest_document(file_path, document_id):

    pages = extract_document(file_path)

    chunks = create_chunks(pages, document_id)

    store_chunks(chunks)

    return {
        "pages": len(pages),
        "chunks": len(chunks),
        "status": "processed"
    }
