
from email.utils import parseaddr

from django.db import transaction

from core.models import InternshipImport, InternshipReviewLog
from core.gmail_service import get_recent_messages
from core.gmail_filter import (
    is_swe_mailing_list_email,
    clean_email_body,
)

from services.gemini_extraction import (
    compute_content_hash,
    extract_internship_with_gemini,
)


def sync_gmail_internships(admin_user):
    emails = get_recent_messages(
        max_results=50,
        query='from:studentswe@diu.edu.bd'
    )

    drafts_created = []
    duplicates = 0
    skipped_not_internship = 0
    skipped_unreliable = 0
    skipped_invalid = 0

    for email in emails:
        if not is_swe_mailing_list_email(email):
            continue

        subject = (email.get('subject') or '').strip()
        body = clean_email_body(email.get('body', ''))

        if not subject or len(body) < 20:
            skipped_invalid += 1
            continue

        content_hash = compute_content_hash(body)

        if InternshipImport.objects.filter(
            content_hash=content_hash
        ).exists():
            duplicates += 1
            continue

        _, sender_email = parseaddr(email.get('from', ''))

        extraction_status, extracted_data = (
            extract_internship_with_gemini(
                email_subject=subject,
                email_content=body,
                source_link=''
            )
        )

        if (
            extraction_status != 'success'
            or not isinstance(extracted_data, dict)
            or extracted_data.get('is_internship') is not True
        ):
            if (
                extraction_status == 'success'
                and isinstance(extracted_data, dict)
                and extracted_data.get('is_internship') is False
            ):
                skipped_not_internship += 1
            else:
                skipped_unreliable += 1

            continue

        with transaction.atomic():
            if InternshipImport.objects.filter(
                content_hash=content_hash
            ).exists():
                duplicates += 1
                continue

            import_record = InternshipImport.objects.create(
                email_subject=subject,
                sender_email=sender_email,
                original_email_content=body,
                source_link='',
                content_hash=content_hash,
                import_status='pending',
                extraction_status='success',
                extraction_result=extracted_data,
                created_by=admin_user
            )

            InternshipReviewLog.objects.create(
                internship_import=import_record,
                admin=admin_user,
                action='imported',
                remarks=(
                    'Imported from DIU SWE mailing list via Gmail sync.'
                )
            )

            drafts_created.append({
                'id': import_record.id,
                'email_subject': import_record.email_subject,
                'company_name': extracted_data.get('company_name', ''),
                'position': extracted_data.get('position', '')
            })

    return {
        'success': True,
        'message': 'Gmail synchronization completed.',
        'emails_checked': len(emails),
        'drafts_created': len(drafts_created),
        'duplicates_skipped': duplicates,
        'non_internships_skipped': skipped_not_internship,
        'unreliable_extractions_skipped': skipped_unreliable,
        'invalid_emails_skipped': skipped_invalid,
        'drafts': drafts_created
    }
