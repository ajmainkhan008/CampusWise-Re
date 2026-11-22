
from sentence_transformers import SentenceTransformer
from pypdf import PdfReader

from .models import DocumentChunk


_embedding_model = None


def get_embedding_model():
    global _embedding_model

    if _embedding_model is None:
        _embedding_model = SentenceTransformer(
            'sentence-transformers/all-MiniLM-L6-v2'
        )

    return _embedding_model


def split_text(text, chunk_size=1000, overlap=150):
    chunks = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        if end < len(text):
            boundary = text.rfind(' ', start, end)

            if boundary > start:
                end = boundary

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= len(text):
            break

        start = end - overlap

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

        texts = [chunk['content'] for chunk in all_chunks]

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
        document.save(update_fields=['status', 'error_message'])

        return len(chunk_objects)

    except Exception as error:
        document.status = 'failed'
        document.error_message = str(error)
        document.save(update_fields=['status', 'error_message'])

        raise
