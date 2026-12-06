
from django.urls import path

from .views import (
    DocumentUploadView,
    DocumentListView,
    DocumentDeleteView,
    ChatView,
    ChatHistoryListView,
    ChatHistoryDetailView,
    AnswerFeedbackView,
    UnansweredQuestionListView,
    AudioTranscriptionView,
    SpeechGenerationView,
)

urlpatterns = [
    # PDF Knowledge Base
    path(
        'documents/',
        DocumentListView.as_view(),
        name='document-list'
    ),

    path(
        'documents/upload/',
        DocumentUploadView.as_view(),
        name='document-upload'
    ),

    path(
        'documents/<int:document_id>/',
        DocumentDeleteView.as_view(),
        name='document-delete'
    ),

    # Chat
    path(
        'chat/',
        ChatView.as_view(),
        name='chat'
    ),

    # Chat History
    path(
        'chat/history/',
        ChatHistoryListView.as_view(),
        name='chat-history-list'
    ),

    path(
        'chat/history/<int:conversation_id>/',
        ChatHistoryDetailView.as_view(),
        name='chat-history-detail'
    ),

    # Five-Star Answer Feedback
    path(
        'chat/feedback/',
        AnswerFeedbackView.as_view(),
        name='chat-feedback'
    ),

    # Unanswered Questions (Admin)
    path(
        'chat/unanswered/',
        UnansweredQuestionListView.as_view(),
        name='unanswered-question-list'
    ),

    # Voice Features
    path(
        'transcribe/',
        AudioTranscriptionView.as_view(),
        name='audio-transcription'
    ),

    path(
        'speak/',
        SpeechGenerationView.as_view(),
        name='speech-generation'
    ),
]
