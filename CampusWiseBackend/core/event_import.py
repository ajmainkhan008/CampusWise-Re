import hashlib
import json
import logging
import os
import re
from datetime import datetime, time, timedelta
from html.parser import HTMLParser
from urllib.parse import urlsplit

import requests
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from .models import CollectionLog, EventImportDraft


logger = logging.getLogger(__name__)

_GRAPH_API_URL = 'https://graph.facebook.com'
_GRAPH_POST_FIELDS = (
    'id,message,created_time,permalink_url,'
    'attachments{title,description,url}'
)
_STRUCTURED_FIELDS = (
    'Type',
    'Start',
    'End',
    'Location',
    'Fee',
    'Registration',
    'Tags',
)
_LABELS = {
    'title': 'title',
    'event title': 'title',
    'description': 'description',
    'event description': 'description',
    'type': 'Type',
    'start': 'Start',
    'start date': 'Start',
    'end': 'End',
    'end date': 'End',
    'location': 'Location',
    'fee': 'Fee',
    'registration': 'Registration',
    'registration link': 'Registration',
    'registration url': 'Registration',
    'tags': 'Tags',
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
        self.metadata = {}
        self.json_ld = []
        self.title_parts = []
        self._in_title = False
        self._in_json_ld = False
        self._script_parts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)

        if tag == 'meta':
            key = (
                attributes.get('property')
                or attributes.get('name')
                or ''
            ).lower()
            content = attributes.get('content', '').strip()
            if key and content:
                self.metadata[key] = content

        if tag in {'script', 'style', 'noscript'}:
            self.hidden_depth += 1
            if (
                tag == 'script'
                and 'application/ld+json'
                in attributes.get('type', '').lower()
            ):
                self._in_json_ld = True
                self._script_parts = []
        elif tag == 'title':
            self._in_title = True
        elif tag in {'p', 'div', 'br', 'li', 'tr', 'h1', 'h2', 'h3'}:
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag == 'title':
            self._in_title = False
        if tag == 'script' and self._in_json_ld:
            serialized = ''.join(self._script_parts).strip()
            try:
                self.json_ld.append(json.loads(serialized))
            except json.JSONDecodeError:
                logger.debug('Ignoring malformed JSON-LD event metadata.')
            self._in_json_ld = False
            self._script_parts = []
        if tag in {'script', 'style', 'noscript'} and self.hidden_depth:
            self.hidden_depth -= 1
        elif tag in {'p', 'div', 'li', 'tr'}:
            self.parts.append('\n')

    def handle_data(self, data):
        if self._in_json_ld:
            self._script_parts.append(data)
            return
        if self._in_title:
            self.title_parts.append(data)
        if not self.hidden_depth:
            self.parts.append(data)


def _json_text(value):
    if isinstance(value, dict):
        return ' '.join(
            _json_text(item)
            for key, item in value.items()
            if str(key).lower() not in {'id', 'typename', 'cursor'}
        )
    if isinstance(value, list):
        return ' '.join(_json_text(item) for item in value)
    if isinstance(value, str):
        return value
    return ''


def _event_objects(value):
    if isinstance(value, list):
        for item in value:
            yield from _event_objects(item)
    elif isinstance(value, dict):
        event_type = value.get('@type', '')
        if isinstance(event_type, list):
            event_type = ' '.join(str(item) for item in event_type)
        if (
            'event' in str(event_type).lower()
            or 'startDate' in value
            or 'endDate' in value
        ):
            yield value
        for child in value.values():
            if isinstance(child, (dict, list)):
                yield from _event_objects(child)


def _as_text(value):
    if isinstance(value, dict):
        return str(
            value.get('name')
            or value.get('streetAddress')
            or value.get('addressLocality')
            or ''
        ).strip()
    if isinstance(value, list):
        return ', '.join(filter(None, (_as_text(item) for item in value)))
    if value is None:
        return ''
    return str(value).strip()


def _fields_from_json(event_data):
    fields = {}
    event_type = event_data.get('@type', '')
    if event_type:
        fields['Type'] = _as_text(event_type)

    for source_key, target_key in (
        ('startDate', 'Start'),
        ('endDate', 'End'),
    ):
        value = event_data.get(source_key)
        if value:
            fields[target_key] = _as_text(value)

    location = _as_text(event_data.get('location'))
    if location:
        fields['Location'] = location

    offers = event_data.get('offers') or {}
    if isinstance(offers, list):
        offers = offers[0] if offers else {}
    if isinstance(offers, dict):
        price = offers.get('price')
        currency = offers.get('priceCurrency')
        if price is not None:
            fields['Fee'] = (
                f'{currency} {price}'.strip()
                if currency
                else str(price)
            )
        registration = offers.get('url')
    else:
        registration = ''

    registration = (
        event_data.get('registrationUrl')
        or event_data.get('registration')
        or registration
    )
    if registration:
        fields['Registration'] = _as_text(registration)

    tags = event_data.get('keywords') or event_data.get('about')
    if tags:
        fields['Tags'] = tags if isinstance(tags, list) else _as_text(tags)

    return fields


def _fields_from_text(text):
    fields = {}
    structured_fields = {}
    body_lines = []
    description_lines = []
    collecting_description = False

    for line in text.splitlines():
        marker = re.search(r'\[Structured Data\]', line, re.IGNORECASE)
        if marker:
            preceding_text = line[:marker.start()].strip()
            if preceding_text:
                body_lines.append(preceding_text)
            collecting_description = False
            line = line[marker.end():].strip()
            if not line:
                continue

        match = re.match(r'^\s*([A-Za-z][A-Za-z ]*)\s*:\s*(.*?)\s*$', line)
        label = match.group(1).strip().lower() if match else ''
        field_name = _LABELS.get(label)
        if field_name:
            value = match.group(2).strip()
            if field_name == 'description':
                description_lines = [value] if value else []
                collecting_description = True
            else:
                collecting_description = False
                fields[field_name] = value
                if field_name in _STRUCTURED_FIELDS and value:
                    structured_fields[field_name] = value
            continue

        if collecting_description:
            description_lines.append(line.strip())
        elif line.strip():
            body_lines.append(line.strip())

    if description_lines:
        fields['description'] = '\n'.join(description_lines).strip()

    tags = structured_fields.get('Tags')
    if isinstance(tags, str):
        structured_fields['Tags'] = [
            tag.strip().strip('\'"')
            for tag in re.split(r'[,;]', tags.strip().strip('[]'))
            if tag.strip()
        ]

    return fields, structured_fields, '\n'.join(body_lines).strip()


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


def parse_event_content(raw_content):
    raw_text = str(raw_content or '').strip()
    parser = _ReadableHTMLParser()
    parser.feed(raw_text)
    visible_text = ''.join(parser.parts).strip()

    structured_objects = list(parser.json_ld)
    if raw_text.startswith(('{', '[')):
        try:
            structured_objects.append(json.loads(raw_text))
        except json.JSONDecodeError:
            pass

    json_event = next(
        (
            event
            for payload in structured_objects
            for event in _event_objects(payload)
        ),
        {},
    )
    json_fields = _fields_from_json(json_event)
    text_source = '\n'.join(filter(None, (
        visible_text,
        parser.metadata.get('og:description', ''),
        parser.metadata.get('description', ''),
        parser.metadata.get('twitter:description', ''),
    )))
    text_fields, text_structured_fields, body_text = _fields_from_text(
        text_source or raw_text
    )
    structured_data = {
        **json_fields,
        **text_structured_fields,
    }

    title = (
        text_fields.get('title')
        or _as_text(json_event.get('name') or json_event.get('headline'))
        or parser.metadata.get('og:title')
        or parser.metadata.get('twitter:title')
        or ''.join(parser.title_parts).strip()
    )
    description = (
        text_fields.get('description')
        or _as_text(json_event.get('description'))
        or parser.metadata.get('og:description')
        or parser.metadata.get('description')
        or parser.metadata.get('twitter:description')
    )

    cleaned_body = clean_event_text(body_text or visible_text or raw_text)
    if not title and cleaned_body:
        title = cleaned_body.splitlines()[0][:200]
    if not description:
        description = cleaned_body

    starts_at = parse_event_datetime(
        structured_data.get('Start') or cleaned_body
    )
    ends_at = parse_event_datetime(structured_data.get('End') or '')
    if structured_data.get('Start'):
        start_datetime = parse_datetime(
            str(structured_data['Start']).replace('Z', '+00:00')
        )
        if start_datetime:
            starts_at = (
                timezone.make_aware(start_datetime)
                if timezone.is_naive(start_datetime)
                else start_datetime
            )
    if structured_data.get('End'):
        end_datetime = parse_datetime(
            str(structured_data['End']).replace('Z', '+00:00')
        )
        if end_datetime:
            ends_at = (
                timezone.make_aware(end_datetime)
                if timezone.is_naive(end_datetime)
                else end_datetime
            )

    location = structured_data.get('Location') or 'DIU Campus'
    registration_url = structured_data.get('Registration', '')
    if urlsplit(registration_url).scheme not in {'http', 'https'}:
        registration_url = ''

    canonical_content = '\n'.join([
        title,
        description,
        json.dumps(structured_data, sort_keys=True, ensure_ascii=False),
    ]).strip()
    cleaned_content = clean_event_text(visible_text or raw_text)
    if not cleaned_content:
        cleaned_content = canonical_content

    return {
        'title': title[:200],
        'description': description or cleaned_content,
        'raw_content': cleaned_content,
        'starts_at': starts_at,
        'ends_at': ends_at,
        'location': location[:200],
        'registration_url': registration_url[:1000],
        'extracted_data': structured_data,
        'content_hash': hashlib.sha256(
            canonical_content.encode('utf-8')
        ).hexdigest(),
        'extraction_status': (
            'success' if title and description and starts_at else 'partial'
        ),
    }


def parse_event_datetime(text):
    normalized = (text or '').translate(_BENGALI_DIGITS)
    parsed_datetime = parse_datetime(normalized.replace('Z', '+00:00'))
    if parsed_datetime:
        return (
            timezone.make_aware(parsed_datetime)
            if timezone.is_naive(parsed_datetime)
            else parsed_datetime
        )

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


def create_event_draft(
    *,
    raw_text,
    source='manual',
    source_url='',
    source_item_id=None,
    created_by=None,
    collection_log=None,
    return_created=False,
):
    extracted = parse_event_content(raw_text)
    if not extracted['title'] or not extracted['description']:
        raise ValueError('Could not extract an event title and description.')

    if source_item_id:
        existing = EventImportDraft.objects.filter(
            source_name=source,
            source_item_id=source_item_id,
        ).first()
        if existing:
            return (existing, False) if return_created else existing

    content_hash = extracted['content_hash']
    existing = EventImportDraft.objects.filter(
        content_hash=content_hash,
    ).first()
    if existing:
        return (existing, False) if return_created else existing

    deduplication_key = hashlib.sha256(
        content_hash.encode('utf-8')
    ).hexdigest()
    draft, created = EventImportDraft.objects.get_or_create(
        deduplication_key=deduplication_key,
        defaults={
            'title': extracted['title'],
            'description': extracted['description'],
            'starts_at': extracted['starts_at'],
            'ends_at': extracted['ends_at'],
            'location': extracted['location'],
            'registration_url': extracted['registration_url'],
            'raw_content': extracted['raw_content'],
            'source_name': source,
            'source_url': source_url or None,
            'source_item_id': source_item_id,
            'content_hash': content_hash,
            'extracted_data': extracted['extracted_data'],
            'visibility': 'students',
            'extraction_status': extracted['extraction_status'],
            'created_by': created_by,
            'collection_log': collection_log,
        },
    )
    return (draft, created) if return_created else draft


class FacebookPageBlocked(Exception):
    pass


def fetch_configured_facebook_posts(page_id, access_token):
    if not page_id:
        raise FacebookPageBlocked(
            'FB_PAGE_ID is not configured; event collection was not started.'
        )
    if not access_token:
        raise FacebookPageBlocked(
            'FB_ACCESS_TOKEN is not configured; event collection was not started.'
        )
    if not re.fullmatch(r'\d+', page_id):
        raise ValueError('FB_PAGE_ID must contain only digits.')

    response = requests.get(
        f'{_GRAPH_API_URL}/{page_id}/posts',
        params={
            'fields': _GRAPH_POST_FIELDS,
            'limit': 50,
        },
        headers={'Authorization': f'Bearer {access_token}'},
        timeout=20,
    )

    if response.status_code in {401, 403, 429}:
        raise FacebookPageBlocked(
            'Meta Graph API denied access to the configured page '
            f'(HTTP {response.status_code}). Check FB_ACCESS_TOKEN and '
            'the token page-read permissions.'
        )

    try:
        payload = response.json()
    except ValueError as error:
        raise requests.RequestException(
            'Meta Graph API returned an invalid response.'
        ) from error

    if isinstance(payload, dict) and payload.get('error'):
        error = payload['error']
        if not isinstance(error, dict):
            raise requests.RequestException(
                'Meta Graph API rejected the request.'
            )
        error_type = error.get('type', 'Graph API error')
        error_code = error.get('code')
        error_message = str(error.get('message') or '').strip()
        details = [error_type]
        if error_code:
            details.append(f'code {error_code}')
        if error_message:
            details.append(error_message)
        raise requests.RequestException(
            f'Meta Graph API rejected the request: {"; ".join(details)}.'
        )

    response.raise_for_status()
    posts = payload.get('data') if isinstance(payload, dict) else None
    if not isinstance(posts, list):
        raise requests.RequestException(
            'Meta Graph API response did not contain a posts list.'
        )
    return posts


def _facebook_post_text(post):
    message = str(post.get('message') or '').strip()
    if message:
        return message

    attachments = post.get('attachments') or {}
    attachment_data = (
        attachments.get('data', [])
        if isinstance(attachments, dict)
        else []
    )
    parts = []
    for attachment in attachment_data:
        if not isinstance(attachment, dict):
            continue
        title = str(attachment.get('title') or '').strip()
        description = str(attachment.get('description') or '').strip()
        if title:
            parts.append(f'Title: {title}')
        if description:
            parts.append(f'Description: {description}')
    return '\n'.join(parts)


def collect_configured_facebook_page():
    page_id = os.getenv('FB_PAGE_ID', '').strip()
    page_url = os.getenv('FB_PAGE_URL', '').strip()
    access_token = os.getenv('FB_ACCESS_TOKEN', '').strip()
    log = CollectionLog.objects.create(
        source_type='facebook',
        source_name=(
            f'Configured Facebook Page ({page_id})'
            if page_id
            else 'Configured Facebook Page'
        ),
        source_url=page_url,
        status='running',
    )

    try:
        posts = fetch_configured_facebook_posts(page_id, access_token)
        log.items_seen = len(posts)
        item_errors = []

        for post in posts:
            if not isinstance(post, dict):
                item_errors.append('A Graph API post had an invalid format.')
                continue

            source_item_id = str(post.get('id') or '').strip()
            raw_text = _facebook_post_text(post)
            source_url = str(post.get('permalink_url') or page_url).strip()
            if not source_item_id:
                item_errors.append('A Graph API post did not include its ID.')
                continue
            if not raw_text:
                item_errors.append(
                    f'Post {source_item_id} had no text or attachment details.'
                )
                continue

            try:
                _, created = create_event_draft(
                    raw_text=raw_text,
                    source='facebook',
                    source_url=source_url,
                    source_item_id=source_item_id,
                    collection_log=log,
                    return_created=True,
                )
                log.drafts_created += int(created)
                log.duplicates += int(not created)
            except ValueError as error:
                item_errors.append(
                    f'Post {source_item_id} could not be drafted: {error}'
                )

        if item_errors:
            log.status = (
                'partial'
                if log.drafts_created or log.duplicates
                else 'failed'
            )
            log.error_message = '; '.join(item_errors[:5])
            log.metadata = {
                'page_id': page_id,
                'items_failed': len(item_errors),
            }
        else:
            log.status = 'succeeded'
            log.error_message = (
                'No posts were returned for the configured page.'
                if not posts
                else ''
            )
            log.metadata = {'page_id': page_id}
    except FacebookPageBlocked as error:
        log.status = 'blocked'
        log.error_message = str(error)
    except requests.RequestException as error:
        logger.warning(
            'Facebook Graph API collection failed (%s).',
            type(error).__name__,
        )
        log.status = 'failed'
        error_message = str(error)
        if access_token:
            error_message = error_message.replace(access_token, '[redacted]')
        log.error_message = error_message
    except ValueError as error:
        log.status = 'failed'
        log.error_message = str(error)
    except Exception as error:
        logger.exception('Unexpected Facebook Graph API collection failure.')
        log.status = 'failed'
        log.error_message = (
            f'Unexpected collection failure ({type(error).__name__}).'
        )
    finally:
        log.completed_at = timezone.now()
        log.save(update_fields=[
            'status',
            'items_seen',
            'drafts_created',
            'duplicates',
            'error_message',
            'metadata',
            'completed_at',
        ])

    return [log]
