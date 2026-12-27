
from sentence_transformers import SentenceTransformer

from app.core.config import settings


model = SentenceTransformer(
    settings.EMBEDDING_MODEL
)


def generate_embeddings(texts):

    embeddings = model.encode(
        texts,
        normalize_embeddings=True
    )

    return embeddings.tolist()
