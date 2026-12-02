
import re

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


def search_events(question):
    """
    Search published events.

    General questions return all published events.
    Specific questions search event titles, descriptions, and locations.
    """

    words = extract_keywords(question)

    events = Event.objects.filter(
        is_published=True
    )

    if words:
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
            'location': event.location or 'Not specified',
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
