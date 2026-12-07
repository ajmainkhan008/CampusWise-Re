
import subprocess
import sys
from pathlib import Path
from datetime import timedelta

from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated, BasePermission
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.db.models import Q, Count

from .serializers import (
    RegisterSerializer,
    AdminRegisterSerializer,
    AdminRegistrationRequestSerializer,
    StudentProfileSerializer,
    EventSerializer,
    StudentEventSerializer,
    EventImportDraftSerializer,
    CollectionLogSerializer,
    InternshipSerializer,
    InternshipImportSerializer,
    InternshipBookmarkSerializer,
    InternshipReviewLogSerializer,
)

from .models import (
    User,
    Student,
    Event,
    EventImportDraft,
    CollectionLog,
    AdminRegistrationRequest,
    Internship,
    InternshipImport,
    InternshipBookmark,
    InternshipReviewLog,
)

from services.gemini_extraction import (
    compute_content_hash,
    extract_internship_with_gemini,
    sanitize_input_text,
)

from services.gmail_sync import sync_gmail_internships

from .event_import import (
    collect_configured_facebook_page,
    create_event_draft,
)


class IsAdminUserRole(BasePermission):
    """Allows authenticated CampusWise admins and Django superusers."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.role == 'admin'
                or request.user.is_superuser
            )
        )


class IsStudentOrAdmin(BasePermission):
    """Allows authenticated students, admins, and Django superusers."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.role in ['student', 'admin']
                or request.user.is_superuser
            )
        )


class IsStudentRole(BasePermission):
    """Allows authenticated students and admins to access student-facing pages."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.role in ['student', 'admin']
                or request.user.is_superuser
            )
        )


class IsSuperuser(BasePermission):
    """Allows only authenticated Django superusers."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_superuser
        )


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class AdminRegisterView(generics.CreateAPIView):
    serializer_class = AdminRegisterSerializer
    permission_classes = [AllowAny]


class AdminRegistrationRequestListView(APIView):
    permission_classes = [IsSuperuser]

    def get(self, request):
        requests = AdminRegistrationRequest.objects.all().order_by(
            '-created_at'
        )

        serializer = AdminRegistrationRequestSerializer(
            requests,
            many=True
        )

        return Response(serializer.data)


class AdminRegistrationRequestApproveView(APIView):
    permission_classes = [IsSuperuser]

    def post(self, request, request_id):
        with transaction.atomic():
            admin_request = get_object_or_404(
                AdminRegistrationRequest.objects.select_for_update(),
                pk=request_id
            )

            if admin_request.status != 'pending':
                return Response(
                    {'error': 'This request has already been reviewed.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not admin_request.password_hash:
                return Response(
                    {'error': 'This request does not have a valid password.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if User.objects.filter(
                student_id=admin_request.student_id
            ).exists():
                return Response(
                    {'error': 'An account with this student ID already exists.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if User.objects.filter(
                email__iexact=admin_request.email
            ).exists():
                return Response(
                    {'error': 'An account with this email already exists.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            admin_user = User.objects.create_user(
                student_id=admin_request.student_id,
                email=admin_request.email,
                password=None,
                role='admin'
            )

            admin_user.password = admin_request.password_hash
            admin_user.save(update_fields=['password'])

            Student.objects.create(user=admin_user)

            admin_request.status = 'approved'
            admin_request.reviewed_by = request.user
            admin_request.reviewed_at = timezone.now()
            admin_request.password_hash = ''
            admin_request.save()

        return Response({
            'message': 'Admin registration approved successfully.',
            'student_id': admin_user.student_id
        }, status=status.HTTP_200_OK)


class AdminRegistrationRequestRejectView(APIView):
    permission_classes = [IsSuperuser]

    def post(self, request, request_id):
        with transaction.atomic():
            admin_request = get_object_or_404(
                AdminRegistrationRequest.objects.select_for_update(),
                pk=request_id
            )

            if admin_request.status != 'pending':
                return Response(
                    {'error': 'This request has already been reviewed.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            reason = request.data.get(
                'reason',
                'Admin registration request rejected.'
            )

            admin_request.status = 'rejected'
            admin_request.reviewed_by = request.user
            admin_request.reviewed_at = timezone.now()
            admin_request.rejection_reason = reason
            admin_request.password_hash = ''
            admin_request.save()

        return Response({
            'message': 'Admin registration request rejected successfully.'
        }, status=status.HTTP_200_OK)


class StudentProfileView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        student, created = Student.objects.get_or_create(
            user=request.user
        )

        serializer = StudentProfileSerializer(
            student,
            context={'request': request}
        )

        return Response(serializer.data)

    def patch(self, request):
        student, created = Student.objects.get_or_create(
            user=request.user
        )

        serializer = StudentProfileSerializer(
            student,
            data=request.data,
            partial=True,
            context={'request': request}
        )

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class AdminStudentListView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        students = User.objects.filter(
            role='student'
        ).select_related('student_profile').order_by('student_id')

        student_list = []

        for user in students:
            try:
                profile = user.student_profile
            except Student.DoesNotExist:
                profile = None

            profile_photo = None

            if profile and profile.profile_image:
                profile_photo = request.build_absolute_uri(
                    profile.profile_image.url
                )

            student_list.append({
                'name': user.get_full_name().strip(),
                'student_id': user.student_id,
                'profile_photo': profile_photo,
            })

        return Response(student_list)


class AdminStudentDeleteView(APIView):
    permission_classes = [IsAdminUserRole]

    def delete(self, request, student_id):
        student = get_object_or_404(
            User,
            student_id=student_id,
            role='student'
        )

        with transaction.atomic():
            student.delete()

        return Response({
            'message': 'Student account deleted successfully.'
        }, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')

        if not old_password or not new_password:
            return Response(
                {'error': 'Both passwords are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = request.user

        if not user.check_password(old_password):
            return Response(
                {'error': 'Current password is incorrect.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            from django.contrib.auth.password_validation import validate_password
            validate_password(new_password, user)

        except ValidationError as error:
            return Response(
                {'error': list(error.messages)},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.save()

        return Response({
            'message': 'Password changed successfully.'
        })


# ==========================================
# ADMIN EVENT MANAGEMENT ENDPOINTS
# ==========================================

class StudentEventListView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        now = timezone.now()
        retention_cutoff = now - timedelta(days=30)
        display_cutoff = now - timedelta(hours=24)

        events = Event.objects.filter(
            is_published=True,
            approved_at__isnull=False,
            date__gte=retention_cutoff,
        ).filter(
            Q(ends_at__gte=display_cutoff)
            | Q(ends_at__isnull=True, date__gte=display_cutoff)
        ).order_by('date')

        serializer = StudentEventSerializer(events, many=True)

        return Response(serializer.data)


class EventAdminListView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        events = Event.objects.all().order_by('-date')
        serializer = EventSerializer(events, many=True)

        return Response(serializer.data)

    def post(self, request):
        serializer = EventSerializer(data=request.data)

        if serializer.is_valid():
            event = serializer.save()

            if event.is_published:
                event.approved_by = request.user
                event.approved_at = timezone.now()
                event.save(update_fields=['approved_by', 'approved_at'])

            return Response(
                EventSerializer(event).data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class EventAdminDetailView(APIView):
    permission_classes = [IsAdminUserRole]

    def patch(self, request, event_id):
        event = get_object_or_404(Event, pk=event_id)

        serializer = EventSerializer(
            event,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            event = serializer.save()

            if event.is_published and event.approved_at is None:
                event.approved_by = request.user
                event.approved_at = timezone.now()
                event.save(update_fields=['approved_by', 'approved_at'])

            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    def delete(self, request, event_id):
        event = get_object_or_404(Event, pk=event_id)
        event.delete()

        return Response(
            {'message': 'Event deleted successfully.'},
            status=status.HTTP_200_OK
        )


class EventImportDraftListView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        drafts = EventImportDraft.objects.all()
        serializer = EventImportDraftSerializer(drafts, many=True)

        return Response(serializer.data)

    def post(self, request):
        source = request.data.get('source') or 'manual'

        if source != 'manual':
            return Response(
                {'source': 'Only manual pasted-post imports are supported here.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        raw_text = request.data.get('raw_text') or request.data.get('post_text', '')

        if not isinstance(raw_text, str):
            return Response(
                {'raw_text': 'Post text must be plain text.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(raw_text) > 20000:
            return Response(
                {'raw_text': 'Post text must be 20,000 characters or fewer.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        source_url = request.data.get('source_url') or ''

        if source_url:
            if not isinstance(source_url, str) or len(source_url) > 1000:
                return Response(
                    {'source_url': 'Source URL must be 1,000 characters or fewer.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            try:
                URLValidator()(source_url)
            except ValidationError:
                return Response(
                    {'source_url': 'Enter a valid source URL.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        if not raw_text.strip():
            return Response(
                {
                    'raw_text': (
                        'Paste the post text to import it manually. '
                        'Link-only Facebook scraping is disabled; use Collect Now '
                        'for the configured page.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            draft, created = create_event_draft(
                raw_text=raw_text,
                source=source,
                source_url=source_url,
                created_by=request.user,
                return_created=True,
            )

        except ValueError as error:
            return Response(
                {'raw_text': str(error)},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            EventImportDraftSerializer(draft).data,
            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            )
        )


class EventImportDraftDetailView(APIView):
    permission_classes = [IsAdminUserRole]

    def patch(self, request, draft_id):
        draft = get_object_or_404(EventImportDraft, pk=draft_id)

        if draft.status != 'pending':
            return Response(
                {'detail': 'Only pending event drafts can be edited.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = EventImportDraftSerializer(
            draft,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class EventImportDraftApproveView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request, draft_id):
        with transaction.atomic():
            draft = get_object_or_404(
                EventImportDraft.objects.select_for_update(),
                pk=draft_id
            )

            if draft.status != 'pending':
                return Response(
                    {'detail': 'Only pending event drafts can be approved.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not draft.title.strip() or not draft.description.strip():
                return Response(
                    {'title': 'A title and description are required before approval.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not draft.starts_at:
                return Response(
                    {'date': 'Set an event date before approving this draft.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if draft.ends_at and draft.ends_at <= draft.starts_at:
                return Response(
                    {'ends_at': 'The event end time must be after its start.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            duplicate_query = Q(deduplication_key=draft.deduplication_key)

            if draft.source_item_id:
                duplicate_query |= Q(
                    source_name=draft.source_name,
                    source_item_id=draft.source_item_id,
                )

            duplicate = Event.objects.filter(duplicate_query).first()

            if duplicate:
                return Response(
                    {'detail': 'A matching event already exists; review that event instead.'},
                    status=status.HTTP_409_CONFLICT
                )

            approved_at = timezone.now()

            event = Event.objects.create(
                title=draft.title,
                description=draft.description,
                date=draft.starts_at,
                starts_at=draft.starts_at,
                ends_at=draft.ends_at,
                location=draft.location.strip() or 'DIU Campus',
                registration_url=draft.registration_url,
                source_url=draft.source_url,
                source_name=draft.source_name,
                source_item_id=draft.source_item_id,
                deduplication_key=draft.deduplication_key,
                visibility='students',
                is_published=True,
                approved_by=request.user,
                approved_at=approved_at,
            )

            draft.status = 'approved'
            draft.event = event
            draft.reviewed_by = request.user
            draft.reviewed_at = approved_at

            draft.save(update_fields=[
                'status',
                'event',
                'reviewed_by',
                'reviewed_at',
                'updated_at',
            ])

        return Response(
            EventSerializer(event).data,
            status=status.HTTP_200_OK
        )


class EventImportDraftRejectView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request, draft_id):
        draft = get_object_or_404(EventImportDraft, pk=draft_id)

        if draft.status != 'pending':
            return Response(
                {'detail': 'Only pending event drafts can be rejected.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        draft.status = 'rejected'
        draft.rejection_reason = str(
            request.data.get('reason') or ''
        ).strip()
        draft.reviewed_by = request.user
        draft.reviewed_at = timezone.now()

        draft.save(update_fields=[
            'status',
            'rejection_reason',
            'reviewed_by',
            'reviewed_at',
            'updated_at',
        ])

        return Response(EventImportDraftSerializer(draft).data)


class EventCollectionView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        logs = CollectionLog.objects.all()[:50]

        return Response(
            CollectionLogSerializer(logs, many=True).data
        )

    def post(self, request):
        logs = collect_configured_facebook_page()

        return Response(
            CollectionLogSerializer(logs, many=True).data
        )


# ==========================================
# ADMIN INTERNSHIP MANAGEMENT ENDPOINTS
# ==========================================

class InternshipAdminStatsView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        today = timezone.now().date()

        Internship.objects.filter(
            status='open',
            application_deadline__lt=today
        ).update(
            status='closed',
            updated_at=timezone.now()
        )

        total = Internship.objects.count()

        published = Internship.objects.filter(
            status='open'
        ).count()

        closed = Internship.objects.filter(
            status='closed'
        ).count()

        pending_review = InternshipImport.objects.filter(
            import_status='pending'
        ).count()

        rejected = InternshipImport.objects.filter(
            import_status='rejected'
        ).count()

        pending_admin_requests = 0

        if request.user.is_superuser:
            pending_admin_requests = AdminRegistrationRequest.objects.filter(
                status='pending'
            ).count()

        return Response({
            'total_internships': total,
            'published_internships': published,
            'pending_review': pending_review,
            'closed_internships': closed,
            'rejected_imports': rejected,
            'pending_admin_requests': pending_admin_requests,
        })


class InternshipImportView(APIView):
    permission_classes = [IsAdminUserRole]
    parser_classes = [JSONParser]

    def post(self, request):
        email_subject = request.data.get('email_subject', '').strip()
        sender_email = request.data.get('sender_email', '').strip()

        original_email_content = request.data.get(
            'original_email_content', ''
        ).strip()

        source_link = request.data.get('source_link', '').strip()
        allow_duplicate = request.data.get('allow_duplicate', False)

        if not email_subject:
            return Response(
                {'error': 'Email subject is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not original_email_content or len(original_email_content) < 20:
            return Response(
                {'error': 'Original CDC email content is required (minimum 20 characters).'},
                status=status.HTTP_400_BAD_REQUEST
            )

        content_hash = compute_content_hash(original_email_content)

        existing = InternshipImport.objects.filter(
            content_hash=content_hash
        ).first()

        if existing and not allow_duplicate:
            return Response({
                'duplicate': True,
                'existing_id': existing.id,
                'existing_subject': existing.email_subject,
                'existing_status': existing.import_status,
                'message': 'Duplicate notice detected. This email content has already been imported.'
            }, status=status.HTTP_409_CONFLICT)

        extraction_status, extracted_data = extract_internship_with_gemini(
            email_subject=email_subject,
            email_content=original_email_content,
            source_link=source_link
        )

        import_record = InternshipImport.objects.create(
            email_subject=email_subject,
            sender_email=sender_email,
            original_email_content=original_email_content,
            source_link=source_link,
            content_hash=content_hash,
            import_status='pending',
            extraction_status=extraction_status,
            extraction_result=extracted_data,
            created_by=request.user
        )

        InternshipReviewLog.objects.create(
            internship_import=import_record,
            admin=request.user,
            action='imported',
            remarks=f"Imported with status: {extraction_status}"
        )

        serializer = InternshipImportSerializer(import_record)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


# ==========================================
# GMAIL INTERNSHIP SYNCHRONIZATION
# ==========================================

class GmailInternshipSyncView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request):
        try:
            result = sync_gmail_internships(request.user)

            return Response(
                result,
                status=status.HTTP_200_OK
            )

        except FileNotFoundError:
            return Response(
                {
                    'error': 'Gmail is not connected. Connect Gmail first.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        except Exception as exc:
            print(
                'GMAIL SYNC ERROR:',
                type(exc).__name__,
                str(exc)
            )

            return Response(
                {
                    'error': 'Gmail synchronization failed. Check the backend terminal.'
                },
                status=status.HTTP_502_BAD_GATEWAY
            )


class InternshipDraftListView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        drafts = InternshipImport.objects.filter(
            import_status='pending'
        ).order_by('-created_at')

        serializer = InternshipImportSerializer(drafts, many=True)

        return Response(serializer.data)


class InternshipDraftDetailView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request, import_id):
        try:
            draft = InternshipImport.objects.get(pk=import_id)

        except InternshipImport.DoesNotExist:
            return Response(
                {'error': 'Draft not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = InternshipImportSerializer(draft)

        return Response(serializer.data)

    def patch(self, request, import_id):
        try:
            draft = InternshipImport.objects.get(pk=import_id)

        except InternshipImport.DoesNotExist:
            return Response(
                {'error': 'Draft not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        updated_extraction = request.data.get(
            'extraction_result',
            draft.extraction_result
        )

        if isinstance(updated_extraction, dict):
            draft.extraction_result = updated_extraction

        if 'email_subject' in request.data:
            draft.email_subject = request.data['email_subject']

        if 'source_link' in request.data:
            draft.source_link = request.data['source_link']

        draft.save()

        InternshipReviewLog.objects.create(
            internship_import=draft,
            admin=request.user,
            action='edited',
            remarks="Admin updated draft extraction fields."
        )

        serializer = InternshipImportSerializer(draft)

        return Response(serializer.data)


class InternshipDraftApproveView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request, import_id):
        try:
            draft = InternshipImport.objects.get(pk=import_id)

        except InternshipImport.DoesNotExist:
            return Response(
                {'error': 'Draft not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        fields = request.data.get(
            'fields',
            draft.extraction_result or {}
        )

        if draft.extraction_status == 'not_internship':
            is_correction = (
                request.data.get('is_internship_correction', False)
                or fields.get('is_internship', False)
            )

            if not is_correction:
                return Response(
                    {'error': 'This notice was classified as not an internship. Administrative correction (setting is_internship_correction=True) is required to approve it as an internship.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        company_name = fields.get('company_name', '').strip()
        position = fields.get('position', '').strip()
        description = fields.get('description', '').strip()

        if not company_name or not position or not description:
            return Response(
                {'error': 'Company name, position, and description are required for approval.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        deadline = fields.get('application_deadline') or None

        if deadline == '':
            deadline = None

        today = timezone.now().date()
        parsed_dl = None

        if deadline:
            parsed_dl = (
                parse_date(str(deadline))
                if isinstance(deadline, str)
                else deadline
            )

        initial_status = (
            'closed'
            if parsed_dl and parsed_dl < today
            else 'open'
        )

        with transaction.atomic():
            internship, _ = Internship.objects.update_or_create(
                import_record=draft,
                defaults={
                    'company_name': company_name,
                    'position': position,
                    'description': description,
                    'eligibility': fields.get('eligibility', ''),
                    'required_skills': fields.get('required_skills', []),
                    'location': fields.get('location', ''),
                    'employment_type': fields.get('employment_type', 'On-site') or 'On-site',
                    'stipend': fields.get('stipend', ''),
                    'application_deadline': deadline,
                    'application_url': fields.get('application_url', ''),
                    'application_email': fields.get('application_email', ''),
                    'application_instructions': fields.get('application_instructions', ''),
                    'source_link': draft.source_link or fields.get('source_link', ''),
                    'visibility': 'students',
                    'status': initial_status,
                    'published_at': timezone.now(),
                    'approved_by': request.user,
                    'created_by': draft.created_by or request.user,
                }
            )

            draft.import_status = 'approved'
            draft.reviewed_by = request.user
            draft.reviewed_at = timezone.now()
            draft.save()

            InternshipReviewLog.objects.create(
                internship_import=draft,
                internship=internship,
                admin=request.user,
                action='approved',
                remarks="Approved and published to student dashboard."
            )

        serializer = InternshipSerializer(
            internship,
            context={'request': request}
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )


class InternshipDraftRejectView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request, import_id):
        try:
            draft = InternshipImport.objects.get(pk=import_id)

        except InternshipImport.DoesNotExist:
            return Response(
                {'error': 'Draft not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        reason = request.data.get(
            'reason',
            'Notice rejected by administrator.'
        ).strip()

        draft.import_status = 'rejected'
        draft.rejection_reason = reason
        draft.reviewed_by = request.user
        draft.reviewed_at = timezone.now()
        draft.save()

        InternshipReviewLog.objects.create(
            internship_import=draft,
            admin=request.user,
            action='rejected',
            remarks=reason
        )

        serializer = InternshipImportSerializer(draft)

        return Response(serializer.data)


class InternshipAdminManageView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request):
        serializer = InternshipSerializer(
            data=request.data,
            context={'request': request}
        )

        if serializer.is_valid():
            internship = serializer.save(
                created_by=request.user,
                approved_by=request.user,
                published_at=timezone.now(),
                visibility='students'
            )

            InternshipReviewLog.objects.create(
                internship=internship,
                admin=request.user,
                action='approved',
                remarks="Manually created and published by admin."
            )

            return Response(
                serializer.data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class InternshipAdminDetailManageView(APIView):
    permission_classes = [IsAdminUserRole]

    def patch(self, request, internship_id):
        try:
            internship = Internship.objects.get(pk=internship_id)

        except Internship.DoesNotExist:
            return Response(
                {'error': 'Internship not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = InternshipSerializer(
            internship,
            data=request.data,
            partial=True,
            context={'request': request}
        )

        if serializer.is_valid():
            serializer.save()

            InternshipReviewLog.objects.create(
                internship=internship,
                admin=request.user,
                action='edited',
                remarks="Admin updated internship details."
            )

            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    def delete(self, request, internship_id):
        try:
            internship = Internship.objects.get(pk=internship_id)

        except Internship.DoesNotExist:
            return Response(
                {'error': 'Internship not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        internship.delete()

        return Response({
            'message': 'Internship deleted successfully.'
        }, status=status.HTTP_200_OK)


class InternshipAdminHistoryView(APIView):
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        status_filter = request.query_params.get('status')

        imports = InternshipImport.objects.all().order_by('-created_at')

        if status_filter:
            imports = imports.filter(import_status=status_filter)

        serializer = InternshipImportSerializer(imports, many=True)

        return Response(serializer.data)


# ==========================================
# STUDENT INTERNSHIP ENDPOINTS
# ==========================================

class InternshipListView(APIView):
    permission_classes = [IsStudentOrAdmin]

    def get(self, request):
        today = timezone.now().date()

        Internship.objects.filter(
            status='open',
            application_deadline__lt=today
        ).update(
            status='closed',
            updated_at=timezone.now()
        )

        queryset = Internship.objects.filter(visibility='students')

        status_filter = request.query_params.get('status', 'open')

        if status_filter == 'open':
            queryset = queryset.filter(status='open')

        elif status_filter == 'closed':
            queryset = queryset.filter(status='closed')

        search_query = request.query_params.get('search', '').strip()

        if search_query:
            queryset = queryset.filter(
                Q(company_name__icontains=search_query) |
                Q(position__icontains=search_query) |
                Q(description__icontains=search_query) |
                Q(location__icontains=search_query)
            )

        emp_type = request.query_params.get(
            'employment_type',
            ''
        ).strip()

        if emp_type:
            queryset = queryset.filter(
                employment_type__iexact=emp_type
            )

        location = request.query_params.get('location', '').strip()

        if location:
            queryset = queryset.filter(
                location__icontains=location
            )

        sort_by = request.query_params.get('sort', 'newest')

        if sort_by == 'deadline':
            queryset = queryset.order_by(
                'application_deadline',
                '-published_at'
            )

        else:
            queryset = queryset.order_by(
                '-published_at',
                '-created_at'
            )

        serializer = InternshipSerializer(
            queryset,
            many=True,
            context={'request': request}
        )

        return Response(serializer.data)


class InternshipDetailView(APIView):
    permission_classes = [IsStudentOrAdmin]

    def get(self, request, internship_id):
        try:
            internship = Internship.objects.get(
                pk=internship_id,
                visibility='students'
            )

        except Internship.DoesNotExist:
            return Response(
                {'error': 'Internship not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        internship.check_and_update_expiry()

        serializer = InternshipSerializer(
            internship,
            context={'request': request}
        )

        return Response(serializer.data)


class InternshipBookmarkToggleView(APIView):
    permission_classes = [IsStudentOrAdmin]

    def post(self, request, internship_id):
        try:
            internship = Internship.objects.get(pk=internship_id)

        except Internship.DoesNotExist:
            return Response(
                {'error': 'Internship not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        bookmark, created = InternshipBookmark.objects.get_or_create(
            student=request.user,
            internship=internship
        )

        return Response({
            'bookmarked': True,
            'message': 'Internship bookmarked successfully.'
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    def delete(self, request, internship_id):
        try:
            internship = Internship.objects.get(pk=internship_id)

        except Internship.DoesNotExist:
            return Response(
                {'error': 'Internship not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        InternshipBookmark.objects.filter(
            student=request.user,
            internship=internship
        ).delete()

        return Response({
            'bookmarked': False,
            'message': 'Bookmark removed successfully.'
        }, status=status.HTTP_200_OK)


class InternshipBookmarkListView(APIView):
    permission_classes = [IsStudentOrAdmin]

    def get(self, request):
        today = timezone.now().date()

        Internship.objects.filter(
            status='open',
            application_deadline__lt=today
        ).update(
            status='closed',
            updated_at=timezone.now()
        )

        bookmarks = InternshipBookmark.objects.filter(
            student=request.user
        ).select_related('internship')

        internships = [
            bookmark.internship
            for bookmark in bookmarks
        ]

        serializer = InternshipSerializer(
            internships,
            many=True,
            context={'request': request}
        )

        return Response(serializer.data)


class APIHomeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({
            'message': 'CampusWise API is running',
            'status': 'success'
        })


# ==========================================
# ADMIN CLASS ROUTINE SYNCHRONIZATION
# ==========================================

class AdminRoutineSyncView(APIView):
    """Runs the existing routine synchronization script for an admin."""

    permission_classes = [IsAdminUserRole]

    def post(self, request):
        backend_dir = Path(__file__).resolve().parent.parent
        script_path = backend_dir / 'sync_routine.py'

        if not script_path.is_file():
            return Response(
                {'message': 'sync_routine.py was not found in the backend folder.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        try:
            result = subprocess.run(
                [sys.executable, str(script_path)],
                cwd=str(backend_dir),
                capture_output=True,
                text=True,
                encoding='utf-8',
                errors='replace',
                timeout=300,
                check=False,
            )

        except subprocess.TimeoutExpired as exc:
            output_parts = []

            if exc.stdout:
                output_parts.append(
                    exc.stdout.decode('utf-8', errors='replace')
                    if isinstance(exc.stdout, bytes) else exc.stdout
                )

            if exc.stderr:
                output_parts.append(
                    exc.stderr.decode('utf-8', errors='replace')
                    if isinstance(exc.stderr, bytes) else exc.stderr
                )

            return Response(
                {
                    'message': 'Routine synchronization timed out after 5 minutes.',
                    'output': '\\n'.join(output_parts),
                },
                status=status.HTTP_504_GATEWAY_TIMEOUT
            )

        except Exception as exc:
            return Response(
                {'message': f'Could not start routine synchronization: {exc}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        output = '\\n'.join(
            part
            for part in [result.stdout.strip(), result.stderr.strip()]
            if part
        )

        if result.returncode == 0:
            return Response({
                'success': True,
                'message': 'Routine synchronization completed.',
                'output': output,
            }, status=status.HTTP_200_OK)

        return Response(
            {
                'success': False,
                'message': 'Routine synchronization failed.',
                'output': output,
                'return_code': result.returncode,
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
