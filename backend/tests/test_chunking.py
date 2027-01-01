import pytest

from app.services.chunking_service import create_chunks


def test_create_chunks_splits_long_text():
    pages = [{"page": 1, "text": "A" * 2000}]

    chunks = create_chunks(pages, document_id=1, chunk_size=800, overlap=120)

    assert len(chunks) > 1
    assert chunks[0]["page"] == 1
    assert chunks[0]["document_id"] == 1
    assert chunks[0]["location_label"] == "Page 1"
    assert all(chunk["text"] for chunk in chunks)


def test_create_chunks_preserves_custom_location_metadata():
    pages = [
        {
            "page": 3,
            "text": "Quarterly revenue grew by 12 percent.\nOperating margin improved.",
            "location_type": "slide",
            "location_label": "Slide 3",
        }
    ]

    chunks = create_chunks(pages, document_id=42, chunk_size=500, overlap=50)

    assert len(chunks) == 1
    assert chunks[0]["document_id"] == 42
    assert chunks[0]["location_type"] == "slide"
    assert chunks[0]["location_label"] == "Slide 3"


def test_create_chunks_prefers_word_boundary():
    text = ("word " * 100).strip()
    chunks = create_chunks(
        [{"page": 1, "text": text}],
        document_id=7,
        chunk_size=100,
        overlap=10,
    )

    assert len(chunks) > 1
    assert chunks[0]["text"].endswith("word")


def test_create_chunks_validates_config():
    pages = [{"page": 1, "text": "hello world"}]

    with pytest.raises(ValueError, match="CHUNK_SIZE"):
        create_chunks(pages, document_id=1, chunk_size=0, overlap=0)

    with pytest.raises(ValueError, match="CHUNK_OVERLAP"):
        create_chunks(pages, document_id=1, chunk_size=100, overlap=100)
