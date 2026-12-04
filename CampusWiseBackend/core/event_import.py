import json
import hashlib
import re
from datetime import datetime, time, timedelta
from html.parser import HTMLParser

import requests
from django.utils import timezone

from .models import CollectionLog, EventImportDraft


OFFICIAL_EVENT_SOURCES = {
    'swe': 'https://www.facebook.com/profile.php?id=61587718505554',
    'sec': 'https://www.facebook.com/secdiu',
    'diu': 'https://www.facebook.com/daffodilvarsity.edu.bd',
}

_BENGALI_DIGITS = str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789')
_DATE_PATTERNS = (
    (re.compile(r'\b\d{4}-\d{2}-\d{2}\b'), '%Y-%m-%d'),
    (re.compile(r'\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b'), '%d %B %Y'),
    (re.compile(r'\b[A-Za-z]+\s+\d{1,2},?\s+\d{4}\b'), '%B %d, %Y'),
)


class _ReadableHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.hidden_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in {'script', 'style', 'noscript'}:
            self.hidden_depth += 1
        elif tag in {'p', 'div', 'br', 'li', 'tr', 'h1', 'h2', 'h3'}:
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag in {'script', 'style', 'noscript'} and self.hidden_depth:
            self.hidden_depth -= 1
        elif tag in {'p', 'div', 'li', 'tr'}:
            self.parts.append('\n')

    def handle_data(self, data):
        if not self.hidden_depth:
            self.parts.append(data)


def _json_text(value):
    if isinstance(value, dict):
        return ' '.join(
            _json_text(item)
            for key, item in value.items()
            if key.lower() not in {'id', 'typename', 'cursor'}
        )
    if isinstance(value, list):
        return ' '.join(_json_text(item) for item in value)
    if isinstance(value, str):
        return value
    return ''


def clean_event_text(value):
    text = str(value or '').strip()
    if text.startswith(('{', '[')):
        try:
            text = _json_text(json.loads(text))
        except (json.JSONDecodeError, TypeError):
            pass

    parser = _ReadableHTMLParser()
    parser.feed(text)
    text = ''.join(parser.parts)
    lines = [' '.join(line.split()) for line in text.splitlines()]
    return '\n'.join(line for line in lines if line).strip()


def parse_event_datetime(text):
    normalized = (text or '').translate(_BENGALI_DIGITS)
    parsed_date = None

    for pattern, date_format in _DATE_PATTERNS:
        match = pattern.search(normalized)
        if not match:
            continue
        candidate = match.group(0).replace(',', '')
        if date_format == '%B %d, %Y':
            date_format = '%B %d %Y'
        if date_format == '%d %B %Y':
            try:
                parsed_date = datetime.strptime(candidate, date_format)
            except ValueError:
                try:
                    parsed_date = datetime.strptime(candidate, '%d %b %Y')
                except ValueError:
                    continue
        else:
            try:
                parsed_date = datetime.strptime(candidate, date_format)
            except ValueError:
                try:
                    parsed_date = datetime.strptime(candidate, '%b %d %Y')
                except ValueError:
                    continue
        break

    if parsed_date is None:
        return None

    time_match = re.search(
        r'\b(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\b',
        normalized,
        re.IGNORECASE,
    )
    if time_match:
        hour = int(time_match.group(1))
        minute = int(time_match.group(2) or 0)
        meridiem = time_match.group(3).upper()
        if hour < 1 or hour > 12 or minute > 59:
            return None
        hour = hour % 12 + (12 if meridiem == 'PM' else 0)
        event_time = time(hour, minute)
    else:
        event_time = time(10, 0)

    naive_datetime = datetime.combine(parsed_date.date(), event_time)
    return timezone.make_aware(naive_datetime, timezone.get_current_timezone())


def create_event_draft(*, raw_text, source='manual', source_url='', created_by=None):
    cleaned_text = clean_event_text(raw_text)
    if not cleaned_text:
        raise ValueError('Post text is empty after cleaning.')

    first_line = cleaned_text.splitlines()[0][:200]
    event_date = parse_event_datetime(cleaned_text)
    content_hash = hashlib.sha256(cleaned_text.encode('utf-8')).hexdigest()
    deduplication_key = hashlib.sha256(
        f'{source}\n{source_url}\n{content_hash}'.encode('utf-8')
    ).hexdigest()
    draft, _ = EventImportDraft.objects.get_or_create(
        deduplication_key=deduplication_key,
        defaults={
            'title': first_line,
            'description': cleaned_text,
            'starts_at': event_date,
            'ends_at': event_date + timedelta(hours=2) if event_date else None,
            'location': 'DIU Campus',
            'raw_content': cleaned_text,
            'source_name': source,
            'source_url': source_url or None,
            'content_hash': content_hash,
            'extracted_data': {},
            'visibility': 'students',
            'extraction_status': 'partial',
            'created_by': created_by,
        },
    )
    return draft


def _facebook_response_blocked(response, body):
    if response.status_code in {401, 403, 429}:
        return True

    lowered_body = body.lower()
    return any(
        marker in lowered_body
        for marker in (
            'checkpoint',
            'login_form',
            'log in to facebook',
            'login to facebook',
            'you must log in',
        )
    )


def collect_official_event_sources():
    logs = []
    for source, source_url in OFFICIAL_EVENT_SOURCES.items():
        try:
            response = requests.get(
                source_url,
                headers={
                    'User-Agent': (
                        'Mozilla/5.0 (compatible; CampusWiseEvents/1.0)'
                    )
                },
                timeout=10,
            )
            body = response.text or ''
            if _facebook_response_blocked(response, body):
                logs.append(CollectionLog.objects.create(
                    source_type='facebook',
                    source_name=source.upper(),
                    source_url=source_url,
                    status='blocked',
                    error_message=(
                        'Facebook did not provide public post content without '
                        'authentication. Paste the post text and link to '
                        'create a review draft.'
                    ),
                    completed_at=timezone.now(),
                ))
                continue

            response.raise_for_status()
            parser = _ReadableHTMLParser()
            parser.feed(body)
            visible_text = ''.join(parser.parts).strip()
            message = (
                'Public page fetched; no structured event posts were '
                'available. Paste post text and link for review.'
                if visible_text
                else 'No readable public event content was returned.'
            )
            logs.append(CollectionLog.objects.create(
                source_type='facebook',
                source_name=source.upper(),
                source_url=source_url,
                status='succeeded',
                error_message=message,
                completed_at=timezone.now(),
            ))
        except requests.RequestException:
            logs.append(CollectionLog.objects.create(
                source_type='facebook',
                source_name=source.upper(),
                source_url=source_url,
                status='failed',
                error_message='Could not retrieve this public Facebook page.',
                completed_at=timezone.now(),
            ))

    return logs
