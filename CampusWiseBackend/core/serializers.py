
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone

from rest_framework import serializers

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


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    department = serializers.CharField(required=False, allow_blank=True)
    batch = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            'id',
            'student_id',
            'email',
            'password',
            'department',
            'batch',
            'role'
        ]
        read_only_fields = ['id', 'role']

    def create(self, validated_data):
        department = validated_data.pop('department', '')
        batch = validated_data.pop('batch', '')

        user = User.objects.create_user(
            **validated_data,
            role='student'
        )

        Student.objects.create(
            user=user,
            department=department,
            batch=batch
        )

        return user


class AdminRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    class Meta:
        model = AdminRegistrationRequest
        fields = [
            'id',
            'student_id',
            'email',
            'password',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def validate(self, attrs):
        student_id = attrs.get('student_id')
        email = attrs.get('email')

        if User.objects.filter(student_id=student_id).exists():
            raise serializers.ValidationError({
                'student_id': 'An account with this student ID already exists.'
            })

        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError({
                'email': 'An account with this email already exists.'
            })

        pending_requests = AdminRegistrationRequest.objects.filter(
            status='pending'
        )

        if pending_requests.filter(student_id=student_id).exists():
            raise serializers.ValidationError({
                'student_id': 'A pending admin request already exists for this student ID.'
            })

        if pending_requests.filter(email__iexact=email).exists():
            raise serializers.ValidationError({
                'email': 'A pending admin request already exists for this email.'
            })

        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')

        admin_request = AdminRegistrationRequest.objects.create(
            **validated_data,
            password_hash=make_password(password),
            status='pending'
        )

        return admin_request


class AdminRegistrationRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdminRegistrationRequest
        fields = [
            'id',
            'student_id',
            'email',
            'status',
            'created_at',
            'reviewed_at',
            'rejection_reason',
        ]
        read_only_fields = fields


class StudentProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(
        source='user.first_name',
        required=False,
        allow_blank=True
    )
    last_name = serializers.CharField(
        source='user.last_name',
        required=False,
        allow_blank=True
    )
    student_id = serializers.CharField(
        source='user.student_id',
        read_only=True
    )
    email = serializers.EmailField(
        source='user.email',
        read_only=True
    )
    role = serializers.CharField(
        source='user.role',
        read_only=True
    )
    is_superuser = serializers.BooleanField(
        source='user.is_superuser',
        read_only=True
    )
    profile_image = serializers.ImageField(
        required=False,
        allow_null=True
    )

    class Meta:
        model = Student
        fields = [
            'student_id',
            'first_name',
            'last_name',
            'email',
            'department',
            'batch',
            'section',
            'lab_section',
            'profile_image',
            'role',
            'is_superuser',
        ]

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})

        instance.user.first_name = user_data.get(
            'first_name', instance.user.first_name
        )
        instance.user.last_name = user_data.get(
            'last_name', instance.user.last_name
        )
        instance.user.save()

        return super().update(instance, validated_data)


class EventSerializer(serializers.ModelSerializer):
    location = serializers.CharField(
        required=False,
        allow_blank=True,
        default='DIU Campus'
    )

    class Meta:
        model = Event
        fields = [
            'id',
            'title',
            'description',
            'date',
            'ends_at',
            'location',
            'registration_url',
            'source_url',
            'visibility',
            'is_published',
            'approved_by',
            'approved_at',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'approved_by',
            'approved_at',
            'created_at',
        ]

    def validate_location(self, value):
        return value.strip() or 'DIU Campus'

    def validate(self, attrs):
        event_date = attrs.get(
            'date',
            self.instance.date if self.instance else None
        )
        ends_at = attrs.get(
            'ends_at',
            self.instance.ends_at if self.instance else None
        )
        if event_date and ends_at and ends_at <= event_date:
            raise serializers.ValidationError({
                'ends_at': 'The event end time must be after its start.'
            })
        return attrs


class StudentEventSerializer(serializers.ModelSerializer):
    date_over = serializers.SerializerMethodField()
    registration_url = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id',
            'title',
            'description',
            'date',
            'ends_at',
            'location',
            'registration_url',
            'date_over',
        ]

    def get_date_over(self, obj):
        ends_at = obj.ends_at or obj.date
        return timezone.now() > ends_at

    def get_registration_url(self, obj):
        if self.get_date_over(obj):
            return ''
        return obj.registration_url


class EventImportDraftSerializer(serializers.ModelSerializer):
    date = serializers.DateTimeField(
        source='starts_at',
        required=False,
        allow_null=True
    )
    raw_text = serializers.CharField(source='raw_content', read_only=True)
    source = serializers.CharField(source='source_name', read_only=True)
    created_by_id = serializers.CharField(
        source='created_by.student_id',
        read_only=True
    )
    reviewed_by_id = serializers.CharField(
        source='reviewed_by.student_id',
        read_only=True
    )

    class Meta:
        model = EventImportDraft
        fields = [
            'id',
            'title',
            'description',
            'date',
            'ends_at',
            'location',
            'registration_url',
            'extracted_data',
            'extraction_status',
            'raw_text',
            'source',
            'source_url',
            'status',
            'rejection_reason',
            'created_by_id',
            'reviewed_by_id',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'extracted_data',
            'extraction_status',
            'raw_text',
            'source',
            'source_url',
            'status',
            'rejection_reason',
            'created_by_id',
            'reviewed_by_id',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]

    def validate_location(self, value):
        return value.strip() or 'DIU Campus'

    def validate(self, attrs):
        event_date = attrs.get(
            'starts_at',
            self.instance.starts_at if self.instance else None
        )
        ends_at = attrs.get(
            'ends_at',
            self.instance.ends_at if self.instance else None
        )
        if event_date and ends_at and ends_at <= event_date:
            raise serializers.ValidationError({
                'ends_at': 'The event end time must be after its start.'
            })
        return attrs


class CollectionLogSerializer(serializers.ModelSerializer):
    source = serializers.CharField(source='source_name', read_only=True)
    message = serializers.CharField(source='error_message', read_only=True)
    created_at = serializers.DateTimeField(source='started_at', read_only=True)

    class Meta:
        model = CollectionLog
        fields = [
            'id',
            'source',
            'source_url',
            'status',
            'message',
            'drafts_created',
            'created_at',
        ]
        read_only_fields = fields


class InternshipSerializer(serializers.ModelSerializer):
    is_bookmarked = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    days_left = serializers.SerializerMethodField()

    class Meta:
        model = Internship
        fields = [
            'id',
            'company_name',
            'company_logo',
            'position',
            'description',
            'eligibility',
            'required_skills',
            'location',
            'employment_type',
            'stipend',
            'application_deadline',
            'application_url',
            'application_email',
            'application_instructions',
            'source_link',
            'visibility',
            'status',
            'published_at',
            'is_bookmarked',
            'is_expired',
            'days_left',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'published_at', 'created_at', 'updated_at']

    def get_is_bookmarked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return InternshipBookmark.objects.filter(
                student=request.user,
                internship=obj
            ).exists()
        return False

    def get_is_expired(self, obj):
        return obj.is_expired()

    def get_days_left(self, obj):
        if not obj.application_deadline:
            return None

        from django.utils import timezone
        from django.utils.dateparse import parse_date
        import datetime

        dl = obj.application_deadline

        if isinstance(dl, str):
            dl = parse_date(dl)
        elif isinstance(dl, datetime.datetime):
            dl = dl.date()

        if not dl:
            return None

        diff = (dl - timezone.now().date()).days
        return max(0, diff)


class InternshipImportSerializer(serializers.ModelSerializer):
    internship_id = serializers.SerializerMethodField()
    created_by_id = serializers.CharField(
        source='created_by.student_id',
        read_only=True
    )
    reviewed_by_id = serializers.CharField(
        source='reviewed_by.student_id',
        read_only=True
    )

    class Meta:
        model = InternshipImport
        fields = [
            'id',
            'email_subject',
            'sender_email',
            'original_email_content',
            'source_link',
            'content_hash',
            'import_status',
            'extraction_status',
            'extraction_result',
            'rejection_reason',
            'created_by_id',
            'reviewed_by_id',
            'reviewed_at',
            'created_at',
            'updated_at',
            'internship_id',
        ]
        read_only_fields = ['id', 'content_hash', 'created_at', 'updated_at']

    def get_internship_id(self, obj):
        if hasattr(obj, 'internship') and obj.internship:
            return obj.internship.id
        return None


class InternshipBookmarkSerializer(serializers.ModelSerializer):
    internship = InternshipSerializer(read_only=True)

    class Meta:
        model = InternshipBookmark
        fields = ['id', 'internship', 'created_at']
        read_only_fields = ['id', 'created_at']


class InternshipReviewLogSerializer(serializers.ModelSerializer):
    admin_id = serializers.CharField(
        source='admin.student_id',
        read_only=True
    )

    class Meta:
        model = InternshipReviewLog
        fields = ['id', 'action', 'remarks', 'admin_id', 'created_at']
        read_only_fields = ['id', 'created_at']
