
import random
import re

from django.http import HttpResponse

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework import status

from .models import Document
from .services import process_document
from .retrieval import search_documents
from .campus_retrieval import search_campus_information
from .llm import (
    generate_answer,
    normalize_query,
    detect_answer_language,
)
from .speech import transcribe_audio, generate_speech


ACCESS_DENIED_MESSAGES = {
    'events': [
        "Sorry, you don't have access to DIU event information. Please log in to continue.",
        "DIU event details are available to registered students only. Please log in to your account.",
        "Please log in to your CampusWise student account to explore campus events.",
    ],

    'internships': [
        "Internship information is available to logged-in students only. Please log in first.",
        "Please log in to your CampusWise student account to access internship opportunities.",
        "You need a student account to view internship information. Please sign in.",
    ],

    'routines': [
        "Class routine information is available to students after login.",
        "Please log in to your CampusWise account to view class routines.",
        "Class schedules are restricted to registered students. Please sign in first.",
    ],
}


def detect_restricted_topic(question):
    """
    Detect Events, Internships, and Class Routine questions.
    Supports English and Bengali keywords.
    """

    text = question.lower()

    event_patterns = [
        r'\bevents?\b',
        r'\bcampus activities\b',
        r'\bwhat.s happening\b',
        r'\bhappening on campus\b',
        r'\bdiu programs?\b',
        r'\bcampus programs?\b',
        r'\bcampus event\b',
    ]

    bengali_event_words = [
        'অনুষ্ঠান',
        'ইভেন্ট',
        'কার্যক্রম',
    ]

    if (
        any(re.search(pattern, text) for pattern in event_patterns)
        or any(word in text for word in bengali_event_words)
    ):
        return 'events'

    internship_patterns = [
        r'\binternships?\b',
        r'\bintern\b',
        r'\binternship opportunities\b',
        r'\bjob opportunities\b',
        r'\binternship opening\b',
        r'\bopen positions\b',
    ]

    bengali_internship_words = [
        'ইন্টার্নশিপ',
        'ইন্টার্নশীপ',
        'ইন্টার্ন',
    ]

    if (
        any(re.search(pattern, text) for pattern in internship_patterns)
        or any(word in text for word in bengali_internship_words)
    ):
        return 'internships'

    routine_patterns = [
        r'\bclass routine\b',
        r'\bclass routines\b',
        r'\broutine\b',
        r'\btimetable\b',
        r'\btime table\b',
        r'\bclass schedule\b',
        r'\bclass schedules\b',
    ]

    bengali_routine_words = [
        'ক্লাস রুটিন',
        'ক্লাসের রুটিন',
        'সময়সূচি',
        'সময়সূচি',
        'রুটিন',
    ]

    if (
        any(re.search(pattern, text) for pattern in routine_patterns)
        or any(word in text for word in bengali_routine_words)
    ):
        return 'routines'

    return None


def get_restricted_topic(question, conversation_history):
    """
    Detect restricted topics in the current question.
    Also supports short follow-up questions.
    """

    topic = detect_restricted_topic(question)

    if topic:
        return topic

    previous_user_messages = [
        message['content']
        for message in conversation_history
        if message.get('role') == 'user'
    ]

    words = question.split()

    if len(words) <= 8 and previous_user_messages:
        return detect_restricted_topic(
            previous_user_messages[-1]
        )

    return None


class IsCampusWiseAdmin(IsAuthenticated):

    def has_permission(self, request, view):
        user = request.user

        return (
            super().has_permission(request, view)
            and (
                getattr(user, 'role', None) == 'admin'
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
            user = request.user

            has_campus_access = (
                user.is_authenticated
                and (
                    getattr(user, 'role', None) in ['student', 'admin']
                    or user.is_superuser
                )
            )

            detected_topic = get_restricted_topic(
                question,
                validated_history
            )

            normalized_question = normalize_query(
                question,
                validated_history
            )

            if detected_topic is None:
                detected_topic = get_restricted_topic(
                    normalized_question,
                    validated_history
                )

            # Guests cannot access restricted campus information.
            if not has_campus_access:
                if detected_topic in [
                    'events',
                    'internships',
                    'routines',
                ]:
                    message = random.choice(
                        ACCESS_DENIED_MESSAGES[detected_topic]
                    )

                    return Response(
                        {
                            'answer': message,
                            'sources': [],
                        },
                        status=status.HTTP_200_OK
                    )

            database_topic = (
                detected_topic
                if detected_topic in ['events', 'internships']
                else None
            )

            # Events and Internships use database retrieval.
            # Groq writes the final conversational answer.
            if database_topic:
                campus_information = search_campus_information(
                    normalized_question,
                    is_student=has_campus_access,
                    topic=database_topic,
                )

                if database_topic == 'events':
                    records = campus_information.get('events', [])
                else:
                    records = campus_information.get('internships', [])

                if not records:
                    answer_language = detect_answer_language(question)

                    if database_topic == 'events':
                        answer = (
                            'দুঃখিত, বর্তমানে কোনো ইভেন্ট পাওয়া যায়নি।'
                            if answer_language == 'Bengali'
                            else 'Sorry, there are currently no events available.'
                        )
                    else:
                        answer = (
                            'দুঃখিত, বর্তমানে কোনো internship খোলা নেই।'
                            if answer_language == 'Bengali'
                            else 'Sorry, there are currently no open internships.'
                        )

                else:
                    answer = generate_answer(
                        question,
                        [],
                        campus_information,
                        validated_history,
                        source_type=database_topic,
                    )

                if database_topic == 'events':
                    sources = [
                        {
                            'type': 'event',
                            'title': event.get('title', ''),
                        }
                        for event in records
                    ]
                else:
                    sources = [
                        {
                            'type': 'internship',
                            'title': internship.get('position', ''),
                            'company': internship.get('company', ''),
                        }
                        for internship in records
                    ]

                return Response(
                    {
                        'answer': answer,
                        'sources': sources,
                    },
                    status=status.HTTP_200_OK
                )

            # Other questions continue using PDF retrieval.
            # Event and Internship records are excluded.
            retrieved_chunks = search_documents(
                normalized_question
            )

            empty_campus_information = {
                'events': [],
                'internships': [],
            }

            answer = generate_answer(
                question,
                retrieved_chunks,
                empty_campus_information,
                validated_history,
            )

            sources = [
                {
                    'type': 'pdf',
                    'document': chunk['document_title'],
                    'page': chunk['page_number'],
                }
                for chunk in retrieved_chunks
            ]

            return Response(
                {
                    'answer': answer,
                    'sources': sources,
                },
                status=status.HTTP_200_OK
            )

        except Exception as e:
            print('CHATBOT ERROR:', repr(e))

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

        except Exception as e:
            print('TRANSCRIPTION ERROR:', repr(e))

            return Response(
                {
                    'error': (
                        'Audio transcription failed. '
                        'Please try again.'
                    )
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class SpeechGenerationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        text = request.data.get('text', '')

        if not isinstance(text, str):
            return Response(
                {'error': 'Text must be a string.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        text = text.strip()

        if not text:
            return Response(
                {'error': 'Please provide text to convert into speech.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(text) > 5000:
            return Response(
                {'error': 'Text cannot exceed 5000 characters.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            audio_data = generate_speech(text)

            response = HttpResponse(
                audio_data,
                content_type='audio/mpeg'
            )

            response['Content-Disposition'] = (
                'inline; filename="campuswise.mp3"'
            )
            response['Cache-Control'] = 'no-store'

            return response

        except Exception as e:
            print('SPEECH GENERATION ERROR:', repr(e))

            return Response(
                {
                    'error': (
                        'Speech generation failed. '
                        'Please try again.'
                    )
                },
                status=status.HTTP_502_BAD_GATEWAY
            )
