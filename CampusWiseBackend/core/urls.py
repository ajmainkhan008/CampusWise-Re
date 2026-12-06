
from django.urls import path

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import (
    APIHomeView,
    RegisterView,
    AdminRegisterView,
    AdminRegistrationRequestListView,
    AdminRegistrationRequestApproveView,
    AdminRegistrationRequestRejectView,
    StudentProfileView,
    ChangePasswordView,

    # Admin student management
    AdminStudentListView,
    AdminStudentDeleteView,

    InternshipAdminStatsView,
    InternshipImportView,
    InternshipDraftListView,
    InternshipDraftDetailView,
    InternshipDraftApproveView,
    InternshipDraftRejectView,
    InternshipAdminManageView,
    InternshipAdminDetailManageView,
    InternshipAdminHistoryView,
    GmailInternshipSyncView,

    InternshipListView,
    InternshipDetailView,
    InternshipBookmarkToggleView,
    InternshipBookmarkListView,

    # Admin event management
    EventAdminListView,
    EventAdminDetailView,
    StudentEventListView,
    EventImportDraftListView,
    EventImportDraftDetailView,
    EventImportDraftApproveView,
    EventImportDraftRejectView,
    EventCollectionView,

    # Admin routine synchronization
    AdminRoutineSyncView,
)

# Gmail integration
from .gmail_views import (
    GmailConnectView,
    GmailCallbackView,
)


urlpatterns = [
    path('', APIHomeView.as_view(), name='api_home'),

    # Authentication
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/admin/register/', AdminRegisterView.as_view(), name='admin_register'),
    path('auth/login/', TokenObtainPairView.as_view(), name='login'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/me/', StudentProfileView.as_view(), name='student_profile'),
    path('auth/change-password/', ChangePasswordView.as_view(), name='change_password'),

    # Superuser admin registration approval
    path(
        'auth/admin/requests/',
        AdminRegistrationRequestListView.as_view(),
        name='admin_registration_requests'
    ),
    path(
        'auth/admin/requests/<int:request_id>/approve/',
        AdminRegistrationRequestApproveView.as_view(),
        name='approve_admin_registration'
    ),
    path(
        'auth/admin/requests/<int:request_id>/reject/',
        AdminRegistrationRequestRejectView.as_view(),
        name='reject_admin_registration'
    ),

    # Admin student management
    path(
        'students/admin/',
        AdminStudentListView.as_view(),
        name='admin_student_list'
    ),
    path(
        'students/admin/<str:student_id>/',
        AdminStudentDeleteView.as_view(),
        name='admin_student_delete'
    ),

    # Admin internship management
    path('internships/admin/stats/', InternshipAdminStatsView.as_view(), name='internship_admin_stats'),
    path('internships/admin/import/', InternshipImportView.as_view(), name='internship_admin_import'),
    path('internships/admin/drafts/', InternshipDraftListView.as_view(), name='internship_admin_drafts'),
    path('internships/admin/drafts/<int:import_id>/', InternshipDraftDetailView.as_view(), name='internship_admin_draft_detail'),
    path('internships/admin/drafts/<int:import_id>/approve/', InternshipDraftApproveView.as_view(), name='internship_admin_draft_approve'),
    path('internships/admin/drafts/<int:import_id>/reject/', InternshipDraftRejectView.as_view(), name='internship_admin_draft_reject'),
    path('internships/admin/manual/', InternshipAdminManageView.as_view(), name='internship_admin_manual'),
    path('internships/admin/manage/<int:internship_id>/', InternshipAdminDetailManageView.as_view(), name='internship_admin_detail_manage'),
    path('internships/admin/history/', InternshipAdminHistoryView.as_view(), name='internship_admin_history'),

    # Admin event management
    path('events/admin/', EventAdminListView.as_view(), name='event_admin_list'),
    path('events/admin/<int:event_id>/', EventAdminDetailView.as_view(), name='event_admin_detail'),
    path('events/admin/drafts/', EventImportDraftListView.as_view(), name='event_admin_drafts'),
    path('events/admin/drafts/<int:draft_id>/', EventImportDraftDetailView.as_view(), name='event_admin_draft_detail'),
    path('events/admin/drafts/<int:draft_id>/approve/', EventImportDraftApproveView.as_view(), name='event_admin_draft_approve'),
    path('events/admin/drafts/<int:draft_id>/reject/', EventImportDraftRejectView.as_view(), name='event_admin_draft_reject'),
    path('events/admin/collect/', EventCollectionView.as_view(), name='event_admin_collect'),

    # Admin routine synchronization
    path('routine/admin/sync/', AdminRoutineSyncView.as_view(), name='admin_routine_sync'),

    # Gmail integration
    path(
        'integrations/gmail/connect/',
        GmailConnectView.as_view(),
        name='gmail_connect'
    ),
    path(
        'integrations/gmail/callback/',
        GmailCallbackView.as_view(),
        name='gmail_callback'
    ),
    path(
        'integrations/gmail/sync/',
        GmailInternshipSyncView.as_view(),
        name='gmail_sync'
    ),

    # Student internship endpoints
    path('events/', StudentEventListView.as_view(), name='student_event_list'),
    path('internships/', InternshipListView.as_view(), name='internship_list'),
    path('internships/<int:internship_id>/', InternshipDetailView.as_view(), name='internship_detail'),
    path('internships/<int:internship_id>/bookmark/', InternshipBookmarkToggleView.as_view(), name='internship_bookmark_toggle'),
    path('internships/bookmarks/', InternshipBookmarkListView.as_view(), name='internship_bookmarks_list'),
]
