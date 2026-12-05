
import re
from email.utils import parseaddr

from services.gemini_extraction import extract_internship_with_gemini


SWE_MAILING_LIST = 'studentswe.diu.edu.bd'
SWE_SENDER = 'studentswe@diu.edu.bd'


def is_swe_mailing_list_email(email):
    """
    Check whether an email came through the DIU SWE mailing list.
    """

    headers = email.get('headers', {})

    list_id = headers.get('list-id', '').strip().lower()

    # Remove angle brackets if present.
    list_id = list_id.strip('<>').strip()

    sender_name, sender_address = parseaddr(
        email.get('from', '')
    )

    sender_address = sender_address.lower().strip()

    return (
        list_id == SWE_MAILING_LIST
        and sender_address == SWE_SENDER
    )


def clean_email_body(body):
    """
    Remove excessive whitespace from email content.
    """

    if not body:
        return ''

    body = body.replace('\r\n', '\n')
    body = re.sub(r'\n{3,}', '\n\n', body)
    body = re.sub(r'[ \t]+', ' ', body)

    return body.strip()


def classify_swe_emails(emails):
    """
    Filter SWE mailing-list emails and classify them using Gemini.

    This is a testing function only.
    It does not create database records.
    """

    results = []

    for email in emails:

        if not is_swe_mailing_list_email(email):
            continue

        subject = email.get('subject', '').strip()

        body = clean_email_body(
            email.get('body', '')
        )

        if not subject or len(body) < 20:
            continue

        extraction_status, extraction_result = (
            extract_internship_with_gemini(
                email_subject=subject,
                email_content=body,
                source_link=''
            )
        )

        results.append({
            'gmail_message_id': email.get('id'),
            'subject': subject,
            'sender': email.get('from'),
            'list_id': email.get('headers', {}).get('list-id', ''),
            'extraction_status': extraction_status,
            'extraction_result': extraction_result
        })

    return results
