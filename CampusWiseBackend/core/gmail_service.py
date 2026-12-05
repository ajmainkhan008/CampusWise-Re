
import base64

from django.conf import settings

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

from email.header import decode_header, make_header


TOKEN_FILE = (
    settings.BASE_DIR / 'internship_scrap' / 'gmail-token.json'
)


def get_gmail_service():
    """
    Load Gmail credentials and create an authenticated Gmail API service.
    """

    if not TOKEN_FILE.exists():
        raise FileNotFoundError(
            'Gmail token file not found. Connect Gmail first.'
        )

    credentials = Credentials.from_authorized_user_file(
        str(TOKEN_FILE),
        scopes=[
            'https://www.googleapis.com/auth/gmail.readonly'
        ]
    )

    if credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())

        TOKEN_FILE.write_text(
            credentials.to_json(),
            encoding='utf-8'
        )

    if not credentials.valid:
        raise ValueError(
            'Gmail credentials are invalid. Please reconnect Gmail.'
        )

    return build(
        'gmail',
        'v1',
        credentials=credentials,
        cache_discovery=False
    )


def decode_email_header(value):
    """
    Decode email headers containing encoded characters.
    """

    if not value:
        return ''

    try:
        return str(
            make_header(
                decode_header(value)
            )
        )
    except Exception:
        return value


def get_message_body(payload):
    """
    Extract readable text from an email payload.
    """

    parts = []

    def extract_parts(part):
        mime_type = part.get('mimeType', '')

        body_data = part.get('body', {}).get('data')

        if mime_type == 'text/plain' and body_data:
            decoded = base64.urlsafe_b64decode(
                body_data + '=' * (-len(body_data) % 4)
            )

            parts.append(
                decoded.decode('utf-8', errors='replace')
            )

        for child in part.get('parts', []):
            extract_parts(child)

    extract_parts(payload)

    return '\n'.join(parts).strip()


def get_recent_messages(max_results=10, query=None):
    """
    Retrieve recent Gmail messages.

    An optional Gmail search query can limit which messages are retrieved.

    This function only reads messages.
    It does not modify, delete, or mark emails as read.
    """

    service = get_gmail_service()

    response = service.users().messages().list(
        userId='me',
        maxResults=max_results,
        q=query
    ).execute()

    messages = response.get('messages', [])

    results = []

    for message in messages:
        message_data = service.users().messages().get(
            userId='me',
            id=message['id'],
            format='full'
        ).execute()

        headers = message_data.get(
            'payload', {}
        ).get('headers', [])

        header_map = {
            header['name'].lower(): decode_email_header(
                header.get('value', '')
            )
            for header in headers
        }

        results.append({
            'id': message_data.get('id'),
            'thread_id': message_data.get('threadId'),
            'subject': header_map.get('subject', ''),
            'from': header_map.get('from', ''),
            'to': header_map.get('to', ''),
            'cc': header_map.get('cc', ''),
            'reply_to': header_map.get('reply-to', ''),
            'date': header_map.get('date', ''),
            'list_id': header_map.get('list-id', ''),
            'delivered_to': header_map.get('delivered-to', ''),
            'headers': header_map,
            'body': get_message_body(
                message_data.get('payload', {})
            )
        })

    return results
