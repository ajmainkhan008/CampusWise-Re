
import random
import re

from django.http import HttpResponse
from django.db import transaction

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework import status

from .models import (
    Document,
    ChatConversation,
    ChatMessage,
    AnswerFeedback,
    UnansweredQuestion,
)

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


OUT_OF_SCOPE_MESSAGES = {
    'English': (
        "I'm sorry, but I'm designed to help with DIU and university-related "
        "topics. I can help with academic information, campus activities, "
        "class routines, internships, and university services. "
        "What would you like to know about DIU?"
    ),

    'Bengali': (
        "দুঃখিত, আমি মূলত DIU এবং বিশ্ববিদ্যালয়-সম্পর্কিত "
        "বিষয়ে সাহায্য করার জন্য তৈরি। আমি পড়াশোনা, ক্যাম্পাসের "
        "কার্যক্রম, ক্লাস রুটিন, ইন্টার্নশিপ এবং বিশ্ববিদ্যালয়ের "
        "সেবা সম্পর্কে সাহায্য করতে পারি। DIU সম্পর্কে কী জানতে চান?"
    ),
}


UNIVERSITY_TOPIC_KEYWORDS = [
    'diu',
    'daffodil',
    'university',
    'campus',
    'student',
    'students',
    'department',
    'faculty',
    'semester',
    'academic',
    'admission',
    'admissions',
    'tuition',
    'scholarship',
    'scholarships',
    'credit',
    'credits',
    'course',
    'courses',
    'class',
    'classes',
    'teacher',
    'teachers',
    'faculty member',
    'exam',
    'examination',
    'result',
    'results',
    'assignment',
    'assignments',
    'project',
    'projects',
    'research',
    'library',
    'lab',
    'laboratory',
    'internship',
    'internships',
    'career',
    'careers',
    'job',
    'jobs',
    'event',
    'events',
    'routine',
    'timetable',
    'attendance',
    'registration',
    'hostel',
    'transport',
    'software engineering',
    'computer science',
    'programming',
    'coding',
    'algorithm',
    'algorithms',
    'data structure',
    'data structures',
    'database',
    'databases',
    'network',
    'networking',
    'artificial intelligence',
    'machine learning',
    'cybersecurity',
    'computer',
    'software',
    'technology',
    'engineering',
    'গবেষণা',
    'বিশ্ববিদ্যালয়',
    'বিশ্ববিদ্যালয়',
    'ড্যাফোডিল',
    'ডিআইইউ',
    'ক্যাম্পাস',
    'শিক্ষার্থী',
    'শিক্ষক',
    'বিভাগ',
    'সেমিস্টার',
    'ভর্তি',
    'পরীক্ষা',
    'ফলাফল',
    'অ্যাসাইনমেন্ট',
    'প্রজেক্ট',
    'লাইব্রেরি',
    'ইন্টার্নশিপ',
    'ক্লাস',
    'রুটিন',
    'প্রোগ্রামিং',
    'সফটওয়্যার',
    'সফটওয়্যার',
    'কম্পিউটার',
    'প্রযুক্তি',
    'প্রকৌশল',
]


UNANSWERED_PHRASES = [
    "i don't have enough information",
    "i do not have enough information",
    "i couldn't find relevant information",
    "i could not find relevant information",
    "i don't have information about that",
    "i do not have information about that",
    "the provided documents do not contain",
    "the documents do not contain",
    "not available in the provided documents",
    "i'm unable to find information",
    "i am unable to find information",
    "তথ্যটি আমার কাছে নেই",
    "প্রয়োজনীয় তথ্য পাওয়া যায়নি",
    "প্রয়োজনীয় তথ্য পাওয়া যায়নি",
    "প্রাসঙ্গিক তথ্য খুঁজে পাইনি",
    "যথেষ্ট তথ্য নেই",
]


def clean_saved_user_message(content):
    """
    Remove language instructions from saved user messages
    when displaying chat history.
    """

    if not isinstance(content, str):
        return content

    content = content.strip()

    # Remove the language instruction and keep the actual question.
    content = re.sub(
        r'^Language instruction:.*?User\'s message:\s*',
        '',
        content,
        flags=re.IGNORECASE | re.DOTALL,
    )

    # Remove the "User's message:" prefix if it exists.
    content = re.sub(
        r'^\s*User\'s message:\s*',
        '',
        content,
        flags=re.IGNORECASE,
    )

    return content.strip()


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


def is_university_related(question):
    """
    Basic scope check for the university assistant.
    """

    text = question.lower()

    return any(
        keyword in text
        for keyword in UNIVERSITY_TOPIC_KEYWORDS
    )


def is_unanswered_answer(answer):
    """
    Detect clear cases where the chatbot cannot find
    or provide the requested information.
    """

    text = answer.lower()

    return any(
        phrase in text
        for phrase in UNANSWERED_PHRASES
    )


def get_or_create_conversation(request, conversation_id):
    """
    Create a new conversation or retrieve an existing
    conversation belonging to the authenticated user.
    """

    if not request.user.is_authenticated:
        return None

    if conversation_id is not None:
        try:
            conversation_id = int(conversation_id)
        except (TypeError, ValueError):
            raise ValueError('Invalid conversation ID.')

        try:
            return ChatConversation.objects.get(
                id=conversation_id,
                user=request.user,
            )
        except ChatConversation.DoesNotExist:
            raise LookupError(
                'Conversation not found or access denied.'
            )

    return ChatConversation.objects.create(
        user=request.user,
        title='New Chat',
    )


def save_chat_exchange(
    request,
    conversation,
    question,
    answer,
    sources,
):
    """
    Save both student and guest messages.

    Students receive a persistent conversation.
    Guest messages are saved without a conversation,
    so they can receive feedback but never appear
    in student chat history.
    """

    with transaction.atomic():
        user_message = ChatMessage.objects.create(
            conversation=conversation,
            role='user',
            content=question,
            sources=[],
        )

        assistant_message = ChatMessage.objects.create(
            conversation=conversation,
            role='assistant',
            content=answer,
            sources=sources,
        )

        if conversation is not None:
            if conversation.title == 'New Chat':
                conversation.title = clean_saved_user_message(question)[:200]

            conversation.save()

    return {
        'conversation_id': (
            conversation.id if conversation else None
        ),
        'user_message_id': user_message.id,
        'message_id': assistant_message.id,
    }


def save_unanswered_question(
    request,
    question,
    normalized_question,
    reason,
):
    """
    Save unanswered questions for admin review.
    """

    user = (
        request.user
        if request.user.is_authenticated
        else None
    )

    UnansweredQuestion.objects.create(
        user=user,
        question=question,
        normalized_question=normalized_question,
        reason=reason,
    )


def build_chat_response(
    request,
    conversation,
    question,
    answer,
    sources,
    normalized_question='',
):
    """
    Save the conversation and return a consistent response.
    """

    if is_unanswered_answer(answer):
        try:
            save_unanswered_question(
                request,
                question,
                normalized_question,
                'The chatbot could not find sufficient information.',
            )
        except Exception as e:
            print('UNANSWERED QUESTION LOG ERROR:', repr(e))

    saved_ids = save_chat_exchange(
        request,
        conversation,
        question,
        answer,
        sources,
    )

    return Response(
        {
            'answer': answer,
            'sources': sources,
            **saved_ids,
        },
        status=status.HTTP_200_OK,
    )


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

        conversation = None

        try:
            user = request.user

            has_campus_access = (
                user.is_authenticated
                and (
                    getattr(user, 'role', None) in ['student', 'admin']
                    or user.is_superuser
                )
            )

            conversation_id = request.data.get('conversation_id')

            if user.is_authenticated:
                try:
                    conversation = get_or_create_conversation(
                        request,
                        conversation_id,
                    )
                except ValueError as e:
                    return Response(
                        {'error': str(e)},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                except LookupError as e:
                    return Response(
                        {'error': str(e)},
                        status=status.HTTP_404_NOT_FOUND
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
                            'conversation_id': None,
                            'user_message_id': None,
                            'message_id': None,
                        },
                        status=status.HTTP_200_OK
                    )

            database_topic = (
                detected_topic
                if detected_topic in ['events', 'internships']
                else None
            )

            # Events and Internships use database retrieval.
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

                return build_chat_response(
                    request,
                    conversation,
                    question,
                    answer,
                    sources,
                    normalized_question,
                )

            # Other questions use PDF retrieval.
            retrieved_chunks = search_documents(
                normalized_question
            )

            # Out-of-scope handling.
            if (
                not retrieved_chunks
                and not is_university_related(question)
            ):
                answer_language = detect_answer_language(question)

                answer = OUT_OF_SCOPE_MESSAGES.get(
                    answer_language,
                    OUT_OF_SCOPE_MESSAGES['English'],
                )

                return build_chat_response(
                    request,
                    conversation,
                    question,
                    answer,
                    [],
                    normalized_question,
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

            return build_chat_response(
                request,
                conversation,
                question,
                answer,
                sources,
                normalized_question,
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


class ChatHistoryListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        conversations = ChatConversation.objects.filter(
            user=request.user
        ).order_by('-updated_at')

        data = [
            {
                'id': conversation.id,
                'title': conversation.title,
                'created_at': conversation.created_at,
                'updated_at': conversation.updated_at,
                'message_count': conversation.messages.count(),
            }
            for conversation in conversations
        ]

        return Response(data, status=status.HTTP_200_OK)


class ChatHistoryDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, conversation_id):
        try:
            conversation = ChatConversation.objects.get(
                id=conversation_id,
                user=request.user,
            )
        except ChatConversation.DoesNotExist:
            return Response(
                {'error': 'Conversation not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        messages = conversation.messages.all()

        data = {
            'id': conversation.id,
            'title': conversation.title,
            'created_at': conversation.created_at,
            'updated_at': conversation.updated_at,
            'messages': [
                {
                    'id': message.id,
                    'role': message.role,
                    'content': (
                        clean_saved_user_message(message.content)
                        if message.role == 'user'
                        else message.content
                    ),
                    'sources': message.sources,
                    'created_at': message.created_at,

                    # Return the student's previous rating
                    # when reopening a conversation.
                    'rating': (
                        message.feedback.filter(
                            user=request.user
                        ).values_list(
                            'rating',
                            flat=True
                        ).first()
                        if message.role == 'assistant'
                        else None
                    ),
                }
                for message in messages
            ],
        }

        return Response(data, status=status.HTTP_200_OK)

    def delete(self, request, conversation_id):
        try:
            conversation = ChatConversation.objects.get(
                id=conversation_id,
                user=request.user,
            )
        except ChatConversation.DoesNotExist:
            return Response(
                {'error': 'Conversation not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        conversation.delete()

        return Response(
            {'message': 'Conversation deleted successfully.'},
            status=status.HTTP_200_OK
        )


class AnswerFeedbackView(APIView):

    def get_permissions(self):
        # Only admins can view all submitted ratings.
        if self.request.method == 'GET':
            return [IsCampusWiseAdmin()]

        # Students and guests can submit ratings.
        return [AllowAny()]

    def get(self, request):
        """
        Return all answer ratings for the admin panel.
        """

        feedback_entries = AnswerFeedback.objects.select_related(
            'message',
            'user',
        ).all().order_by('-created_at')

        data = []

        for feedback in feedback_entries:
            data.append({
                'id': feedback.id,
                'message_id': feedback.message_id,
                'rating': feedback.rating,
                'user': (
                    feedback.user.student_id
                    if feedback.user else 'Guest'
                ),
                'answer': feedback.message.content,
                'created_at': feedback.created_at,
            })

        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        """
        Submit or update a five-star rating.
        """

        message_id = request.data.get('message_id')
        rating = request.data.get('rating')

        try:
            message_id = int(message_id)
            rating = int(rating)
        except (TypeError, ValueError):
            return Response(
                {'error': 'A valid message ID and rating are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if rating < 1 or rating > 5:
            return Response(
                {'error': 'Rating must be between 1 and 5.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            message = ChatMessage.objects.get(
                id=message_id,
                role='assistant',
            )
        except ChatMessage.DoesNotExist:
            return Response(
                {'error': 'Assistant message not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if request.user.is_authenticated:

            # Logged-in users can only rate their own messages.
            if (
                message.conversation is None
                or message.conversation.user_id != request.user.id
            ):
                return Response(
                    {'error': 'You cannot rate another user\'s answer.'},
                    status=status.HTTP_403_FORBIDDEN
                )

            feedback_user = request.user

        else:

            # Guests can only rate standalone guest messages.
            if message.conversation is not None:
                return Response(
                    {'error': 'This answer cannot be rated by a guest.'},
                    status=status.HTTP_403_FORBIDDEN
                )

            feedback_user = None

        feedback = AnswerFeedback.objects.filter(
            message=message,
            user=feedback_user,
        ).first()

        if feedback:
            feedback.rating = rating
            feedback.save(update_fields=['rating', 'updated_at'])
        else:
            feedback = AnswerFeedback.objects.create(
                message=message,
                user=feedback_user,
                rating=rating,
            )

        return Response(
            {
                'message': 'Thank you for your feedback.',
                'message_id': message.id,
                'rating': feedback.rating,
            },
            status=status.HTTP_200_OK
        )


class UnansweredQuestionListView(APIView):
    permission_classes = [IsCampusWiseAdmin]

    def get(self, request):
        questions = UnansweredQuestion.objects.select_related(
            'user'
        ).all().order_by('-created_at')

        data = [
            {
                'id': question.id,
                'question': question.question,
                'normalized_question': question.normalized_question,
                'reason': question.reason,
                'is_resolved': question.is_resolved,
                'created_at': question.created_at,
                'user': (
                    question.user.student_id
                    if question.user else 'Guest'
                ),
            }
            for question in questions
        ]

        return Response(data, status=status.HTTP_200_OK)

    def patch(self, request):
        question_id = request.data.get('question_id')
        is_resolved = request.data.get('is_resolved')

        if not isinstance(is_resolved, bool):
            return Response(
                {'error': 'is_resolved must be true or false.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            question = UnansweredQuestion.objects.get(
                id=question_id
            )
        except (
            UnansweredQuestion.DoesNotExist,
            ValueError,
            TypeError
        ):
            return Response(
                {'error': 'Unanswered question not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        question.is_resolved = is_resolved
        question.save(update_fields=['is_resolved'])

        return Response(
            {
                'message': 'Question status updated successfully.',
                'id': question.id,
                'is_resolved': question.is_resolved,
            },
            status=status.HTTP_200_OK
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
