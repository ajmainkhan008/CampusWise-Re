
import re
from datetime import datetime, time, timedelta

from django.db.models import (
    Q,
    Case,
    When,
    IntegerField,
    Value,
)
from django.utils import timezone

from core.models import Event, Internship


# Words that describe the question rather than the actual subject.
# These are removed before searching database records.
STOP_WORDS = {
    # Common English words
    'the', 'and', 'for', 'are', 'was', 'were', 'with',
    'what', 'when', 'where', 'which', 'who', 'how',
    'can', 'could', 'would', 'should', 'tell', 'show',
    'give', 'find', 'about', 'from', 'this', 'that',
    'have', 'has', 'any', 'all', 'please', 'me',
    'is', 'in', 'on', 'at', 'to', 'of', 'a', 'an',
    'do', 'does', 'did', 'there', 'their', 'it',
    'here', 'my', 'your', 'you', 'i', 'we', 'they',
    'am', 'be', 'been', 'being', 'was', 'were',
    'as', 'by', 'or', 'but', 'if', 'then',
    'its', 'our', 'us', 'them', 'these', 'those',

    # General event-related words
    'event', 'events', 'upcoming', 'happening',
    'happen', 'activity', 'activities', 'program',
    'programs', 'currently', 'current', 'list',
    'now', 'today', 'tomorrow', 'tonight',
    'latest', 'recent', 'soon', 'right',

    # General internship-related words
    'intern', 'interns', 'internship', 'internships',
    'opportunity', 'opportunities', 'open',

    # General university-related words
    'diu', 'campus', 'university', 'information',
    'available', 'availability',
}


def extract_keywords(question):
    """
    Extract meaningful English keywords from a normalized question.
    """

    if not isinstance(question, str):
        return []

    words = re.findall(r'[a-zA-Z0-9]+', question.lower())

    return [
        word for word in words
        if len(word) >= 3 and word not in STOP_WORDS
    ]


def build_relevance_score(words):
    """
    Give higher relevance to records whose titles match the question.
    Multiple matching title words increase the score.
    """

    score = Value(0, output_field=IntegerField())

    for word in words:
        score = score + Case(
            When(title__icontains=word, then=Value(3)),
            default=Value(0),
            output_field=IntegerField(),
        )

    return score


def requested_event_date_range(question):
    """
    Resolve explicit dates and tomorrow phrasing in the configured timezone.
    """

    text = (question or '').translate(str.maketrans(
        '০১২৩৪৫৬৭৮৯',
        '0123456789',
    ))
    requested_date = None

    iso_match = re.search(r'\b\d{4}-\d{2}-\d{2}\b', text)
    if iso_match:
        try:
            requested_date = datetime.strptime(
                iso_match.group(0),
                '%Y-%m-%d',
            ).date()
        except ValueError:
            requested_date = None

    if requested_date is None:
        date_patterns = (
            (r'\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b', ('%d %B %Y', '%d %b %Y')),
            (r'\b[A-Za-z]+\s+\d{1,2},?\s+\d{4}\b', ('%B %d %Y', '%b %d %Y')),
            (r'\b\d{1,2}/\d{1,2}/\d{4}\b', ('%d/%m/%Y',)),
        )
        for pattern, formats in date_patterns:
            match = re.search(pattern, text)
            if not match:
                continue
            candidate = match.group(0).replace(',', '')
            for date_format in formats:
                try:
                    requested_date = datetime.strptime(
                        candidate,
                        date_format,
                    ).date()
                    break
                except ValueError:
                    continue
            if requested_date:
                break

    if requested_date is None:
        lowered = text.lower()
        if (
            'tomorrow' in lowered
            or any(word in text for word in ('আগামীকাল', 'কালকে', 'কাল'))
        ):
            requested_date = timezone.localdate() + timedelta(days=1)

    if requested_date is None:
        return None

    day_start = timezone.make_aware(
        datetime.combine(requested_date, time.min),
        timezone.get_current_timezone(),
    )
    day_end = day_start + timedelta(days=1)
    return day_start, day_end


def search_events(question):
    """
    Search published events.

    General questions return all published events.
    Specific questions search event titles, descriptions, and locations.
    """

    words = extract_keywords(question)

    now = timezone.now()
    retention_cutoff = now - timedelta(days=30)
    events = Event.objects.filter(
        is_published=True,
        approved_at__isnull=False,
        date__gte=retention_cutoff,
    ).filter(
        Q(date__gte=now)
        | Q(ends_at__gte=now)
        | Q(ends_at__isnull=True, date__gte=now)
    )

    requested_range = requested_event_date_range(question)
    if requested_range:
        range_start, range_end = requested_range
        events = events.filter(
            date__gte=range_start,
            date__lt=range_end,
        )

    if words and not requested_range:
        event_query = Q()

        for word in words:
            event_query |= (
                Q(title__icontains=word)
                | Q(description__icontains=word)
                | Q(location__icontains=word)
            )

        events = (
            events
            .filter(event_query)
            .annotate(
                relevance_score=build_relevance_score(words)
            )
            .order_by('-relevance_score', 'date')
        )

    else:
        # No meaningful search keywords means the user wants
        # a general list, not a keyword-filtered search.
        events = events.order_by('date')

    results = []

    for event in events:
        event_date = event.date

        if timezone.is_aware(event_date):
            date_display = timezone.localtime(
                event_date
            ).strftime('%d %B %Y, %I:%M %p')
        else:
            date_display = event_date.strftime(
                '%d %B %Y, %I:%M %p'
            )

        results.append({
            'title': event.title,
            'description': event.description or '',
            'date': event_date.isoformat(),
            'date_display': date_display,
            'ends_at': event.ends_at.isoformat() if event.ends_at else '',
            'location': event.location or 'DIU Campus',
            'registration_url': event.registration_url or '',
        })

    return results


def build_internship_relevance_score(words):
    """
    Give higher relevance to internships whose position matches the question.
    """

    score = Value(0, output_field=IntegerField())

    for word in words:
        score = score + Case(
            When(position__icontains=word, then=Value(3)),
            When(company_name__icontains=word, then=Value(2)),
            default=Value(0),
            output_field=IntegerField(),
        )

    return score


def search_internships(question):
    """
    Search open internships.

    General questions return all open internships.
    Specific questions search relevant internship fields.
    """

    words = extract_keywords(question)

    internships = Internship.objects.filter(
        status='open'
    )

    if words:
        internship_query = Q()

        for word in words:
            internship_query |= (
                Q(company_name__icontains=word)
                | Q(position__icontains=word)
                | Q(description__icontains=word)
                | Q(eligibility__icontains=word)
                | Q(required_skills__icontains=word)
                | Q(location__icontains=word)
            )

        internships = (
            internships
            .filter(internship_query)
            .annotate(
                relevance_score=build_internship_relevance_score(words)
            )
            .order_by(
                '-relevance_score',
                '-published_at',
                '-created_at',
            )
        )

    else:
        # No meaningful keywords means the user wants
        # a general list of open internships.
        internships = internships.order_by(
            '-published_at',
            '-created_at',
        )

    results = []

    for internship in internships:
        results.append({
            'company': internship.company_name,
            'position': internship.position,
            'description': internship.description or '',
            'eligibility': internship.eligibility or '',
            'required_skills': internship.required_skills or [],
            'location': internship.location or 'Not specified',
            'stipend': internship.stipend,
            'deadline': (
                internship.application_deadline.isoformat()
                if internship.application_deadline else None
            ),
            'application_url': internship.application_url or '',
            'application_instructions': (
                internship.application_instructions or ''
            ),
        })

    return results


def search_campus_information(
    question,
    is_student=False,
    topic=None,
):
    """
    Retrieve CampusWise database information.

    Guests cannot access Events or Internships.
    Only the requested category is searched.
    """

    information = {
        'events': [],
        'internships': [],
    }

    if not is_student:
        return information

    if topic == 'events':
        information['events'] = search_events(question)

    elif topic == 'internships':
        information['internships'] = search_internships(question)

    return information
