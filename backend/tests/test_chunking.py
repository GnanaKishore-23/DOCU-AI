
from app.services.chunking_service import create_chunks


def test_create_chunks():

    pages = [
        {
            "page": 1,
            "text": "A" * 2000
        }
    ]

    chunks = create_chunks(
        pages,
        document_id=1
    )

    assert len(chunks) > 1

    assert chunks[0]["page"] == 1

    assert chunks[0]["document_id"] == 1

    assert all(
        chunk["text"]
        for chunk in chunks
    )
