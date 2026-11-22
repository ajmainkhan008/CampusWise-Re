
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework import status

from .models import Document
from .services import process_document
from .retrieval import search_documents
from .campus_retrieval import search_campus_information
from .llm import generate_answer, normalize_query
from .speech import transcribe_audio


class IsCampusWiseAdmin(IsAuthenticated):
    def has_permission(self, request, view):
        user = request.user

        return (
            super().has_permission(request, view)
            and (
                user.role == 'admin'
                or user.is_superuser
            )
        )


class DocumentUploadView(APIView):
    permission_classes = [IsCampusWiseAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        uploaded_file = request.FILES.get('file')
        title = request.data.get('title', '').strip()

        if not uploaded_file:
            return Response(
                {'error': 'Please select a PDF file.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not uploaded_file.name.lower().endswith('.pdf'):
            return Response(
                {'error': 'Only PDF files are allowed.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if uploaded_file.size == 0:
            return Response(
                {'error': 'The uploaded file is empty.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if uploaded_file.size > 20 * 1024 * 1024:
            return Response(
                {'error': 'PDF size cannot exceed 20 MB.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if uploaded_file.read(5) != b'%PDF-':
            return Response(
                {'error': 'The uploaded file is not a valid PDF.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        uploaded_file.seek(0)

        if not title:
            title = uploaded_file.name.rsplit('.', 1)[0]

        document = Document.objects.create(
            title=title,
            file=uploaded_file,
            uploaded_by=request.user
        )

        try:
            chunk_count = process_document(document)

            return Response(
                {
                    'message': 'PDF uploaded and processed successfully.',
                    'document_id': document.id,
                    'title': document.title,
                    'status': document.status,
                    'chunks_created': chunk_count,
                },
                status=status.HTTP_201_CREATED
            )

        except Exception:
            return Response(
                {
                    'error': 'PDF uploaded, but processing failed.',
                    'document_id': document.id,
                    'status': document.status,
                    'details': document.error_message,
                },
                status=status.HTTP_422_UNPROCESSABLE_ENTITY
            )


class DocumentListView(APIView):
    permission_classes = [IsCampusWiseAdmin]

    def get(self, request):
        documents = Document.objects.all().order_by('-uploaded_at')

        data = [
            {
                'id': document.id,
                'title': document.title,
                'file': document.file.url if document.file else None,
                'status': document.status,
                'uploaded_by': (
                    document.uploaded_by.student_id
                    if document.uploaded_by else None
                ),
                'uploaded_at': document.uploaded_at,
                'chunk_count': document.chunks.count(),
                'error_message': document.error_message,
            }
            for document in documents
        ]

        return Response(data, status=status.HTTP_200_OK)


class DocumentDeleteView(APIView):
    permission_classes = [IsCampusWiseAdmin]

    def delete(self, request, document_id):
        try:
            document = Document.objects.get(id=document_id)

        except Document.DoesNotExist:
            return Response(
                {'error': 'Document not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if document.file:
            document.file.delete(save=False)

        document.delete()

        return Response(
            {'message': 'Document deleted successfully.'},
            status=status.HTTP_200_OK
        )


class ChatView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        question = request.data.get('question', '')

        if not isinstance(question, str):
            return Response(
                {'error': 'Question must be text.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        question = question.strip()

        if not question:
            return Response(
                {'error': 'Please enter a question.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(question) > 2000:
            return Response(
                {'error': 'Question cannot exceed 2000 characters.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        conversation_history = request.data.get('history', [])

        if not isinstance(conversation_history, list):
            return Response(
                {'error': 'Conversation history must be a list.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        validated_history = []

        for message in conversation_history[-10:]:
            if not isinstance(message, dict):
                continue

            role = message.get('role')
            content = message.get('content')

            if role not in ['user', 'assistant']:
                continue

            if not isinstance(content, str):
                continue

            content = content.strip()

            if not content or len(content) > 2000:
                continue

            validated_history.append({
                'role': role,
                'content': content,
            })

        try:
            is_student = (
                request.user.is_authenticated
                and request.user.role == 'student'
            )

            normalized_question = normalize_query(
                question,
                validated_history
            )

            retrieved_chunks = search_documents(
                normalized_question
            )

            campus_information = search_campus_information(
                normalized_question,
                is_student=is_student
            )

            answer = generate_answer(
                question,
                retrieved_chunks,
                campus_information,
                validated_history
            )

            sources = [
                {
                    'type': 'pdf',
                    'document': chunk['document_title'],
                    'page': chunk['page_number'],
                }
                for chunk in retrieved_chunks
            ]

            sources.extend([
                {
                    'type': 'event',
                    'title': event['title'],
                }
                for event in campus_information['events']
            ])

            sources.extend([
                {
                    'type': 'internship',
                    'title': internship['position'],
                    'company': internship['company'],
                }
                for internship in campus_information['internships']
            ])

            return Response(
                {
                    'answer': answer,
                    'sources': sources,
                },
                status=status.HTTP_200_OK
            )

        except Exception as e:
            print('CHATBOT ERROR:', str(e))

            return Response(
                {
                    'error': (
                        'Something went wrong while generating '
                        'the answer. Please try again.'
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class AudioTranscriptionView(APIView):
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        audio_file = request.FILES.get('audio')

        if not audio_file:
            return Response(
                {'error': 'Please provide an audio recording.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if audio_file.size == 0:
            return Response(
                {'error': 'The audio recording is empty.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if audio_file.size > 25 * 1024 * 1024:
            return Response(
                {'error': 'Audio size cannot exceed 25 MB.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            transcription = transcribe_audio(audio_file)

            if not transcription:
                return Response(
                    {'error': 'No speech could be detected.'},
                    status=status.HTTP_422_UNPROCESSABLE_ENTITY
                )

            return Response(
                {'transcription': transcription},
                status=status.HTTP_200_OK
            )

        except Exception:
            return Response(
                {
                    'error': (
                        'Audio transcription failed. '
                        'Please try again.'
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
