
import re

try:
    from sentence_transformers import SentenceTransformer
except ImportError:
    SentenceTransformer = None

from pypdf import PdfReader

from .models import DocumentChunk


_embedding_model = None


def get_embedding_model():
    global _embedding_model

    if SentenceTransformer is None:
        raise ImportError(
            'sentence-transformers is required to process document embeddings.'
        )

    if _embedding_model is None:
        _embedding_model = SentenceTransformer(
            'intfloat/multilingual-e5-small'
        )

    return _embedding_model


def split_text(text, chunk_size=1200, overlap=200):
    """
    Split text into sentence-aware chunks.

    Tries to keep sentences together instead of cutting
    text at arbitrary character positions.
    """

    text = re.sub(r'\s+', ' ', text).strip()

    if not text:
        return []

    sentences = re.split(
        r'(?<=[.!?।])\s+',
        text
    )

    chunks = []
    current_chunk = []

    for sentence in sentences:
        sentence = sentence.strip()

        if not sentence:
            continue

        current_text = ' '.join(current_chunk)

        # Add sentence if it fits in the current chunk.
        if (
            not current_chunk
            or len(current_text) + len(sentence) + 1 <= chunk_size
        ):
            current_chunk.append(sentence)
            continue

        # Save the current chunk.
        completed_chunk = ' '.join(current_chunk).strip()

        if completed_chunk:
            chunks.append(completed_chunk)

        # Keep some previous sentences for context.
        overlap_sentences = []
        overlap_length = 0

        for previous_sentence in reversed(current_chunk):
            if overlap_length + len(previous_sentence) > overlap:
                break

            overlap_sentences.insert(0, previous_sentence)
            overlap_length += len(previous_sentence)

        current_chunk = overlap_sentences + [sentence]

        # Handle a single sentence longer than the chunk size.
        if len(sentence) > chunk_size:
            current_chunk = []

            for start in range(0, len(sentence), chunk_size - overlap):
                part = sentence[start:start + chunk_size]

                if part.strip():
                    chunks.append(part.strip())

    # Save the remaining text.
    if current_chunk:
        final_chunk = ' '.join(current_chunk).strip()

        if final_chunk:
            chunks.append(final_chunk)

    return chunks


def process_document(document):
    document.status = 'processing'
    document.error_message = ''
    document.save(update_fields=['status', 'error_message'])

    try:
        all_chunks = []

        with document.file.open('rb') as pdf_file:
            reader = PdfReader(pdf_file)

            for page_number, page in enumerate(reader.pages, start=1):
                page_text = page.extract_text() or ''

                page_chunks = split_text(page_text)

                for chunk in page_chunks:
                    all_chunks.append({
                        'content': chunk,
                        'page_number': page_number,
                    })

        if not all_chunks:
            raise ValueError(
                'No extractable text found in this PDF.'
            )

        model = get_embedding_model()

        texts = [
            f"passage: {chunk['content']}"
            for chunk in all_chunks
        ]

        embeddings = model.encode(
            texts,
            batch_size=32,
            show_progress_bar=False,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )

        DocumentChunk.objects.filter(
            document=document
        ).delete()

        chunk_objects = []

        for index, chunk in enumerate(all_chunks):
            chunk_objects.append(
                DocumentChunk(
                    document=document,
                    content=chunk['content'],
                    embedding=embeddings[index].tolist(),
                    page_number=chunk['page_number'],
                    chunk_index=index,
                )
            )

        DocumentChunk.objects.bulk_create(chunk_objects)

        document.status = 'completed'
        document.error_message = ''
        document.save(
            update_fields=['status', 'error_message']
        )

        return len(chunk_objects)

    except Exception as error:
        document.status = 'failed'
        document.error_message = str(error)
        document.save(
            update_fields=['status', 'error_message']
        )
        raise
