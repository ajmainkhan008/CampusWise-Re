
from pgvector.django import CosineDistance

from .models import DocumentChunk
from .services import get_embedding_model


def search_documents(question, limit=5):
    model = get_embedding_model()

    question_embedding = model.encode(
        f"query: {question}",
        convert_to_numpy=True,
        normalize_embeddings=True,
    )

    results = (
        DocumentChunk.objects
        .filter(document__status='completed')
        .annotate(
            distance=CosineDistance(
                'embedding',
                question_embedding.tolist()
            )
        )
        .order_by('distance')[:limit]
    )

    return [
        {
            'content': chunk.content,
            'document_title': chunk.document.title,
            'page_number': chunk.page_number,
            'similarity': 1 - chunk.distance,
        }
        for chunk in results
    ]
