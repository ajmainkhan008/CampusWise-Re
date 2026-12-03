
from pgvector.django import CosineDistance

from .models import DocumentChunk
from .services import get_embedding_model


def search_documents(question, limit=10, min_similarity=0.40):
    if not question or not question.strip():
        return []

    model = get_embedding_model()

    question_embedding = model.encode(
        f"query: {question.strip()}",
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

    relevant_chunks = []
    seen_chunks = set()

    for chunk in results:
        similarity = 1 - float(chunk.distance)

        if similarity < min_similarity:
            continue

        normalized_content = ' '.join(
            chunk.content.lower().split()
        )

        if normalized_content in seen_chunks:
            continue

        seen_chunks.add(normalized_content)

        relevant_chunks.append({
            'content': chunk.content,
            'document_title': chunk.document.title,
            'page_number': chunk.page_number,
            'similarity': round(similarity, 4),
        })

    return relevant_chunks
