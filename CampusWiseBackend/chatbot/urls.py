
from django.urls import path

from .views import (
    DocumentUploadView,
    DocumentListView,
    DocumentDeleteView,
    ChatView,
)

urlpatterns = [
    path('documents/', DocumentListView.as_view(), name='document-list'),
    path('documents/upload/', DocumentUploadView.as_view(), name='document-upload'),
    path('documents/<int:document_id>/', DocumentDeleteView.as_view(), name='document-delete'),
    path('chat/', ChatView.as_view(), name='chat'),
]
