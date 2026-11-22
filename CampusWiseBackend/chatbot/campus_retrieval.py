
from django.db.models import Q

from core.models import Event, Internship


def search_campus_information(question, is_student=False):

    # Guests cannot access Events or Internships.
    if not is_student:
        return {
            'events': [],
            'internships': [],
        }

    words = [
        word.strip('.,?!:;()[]{}"\'')
        for word in question.split()
        if len(word.strip('.,?!:;()[]{}"\'')) >= 3
    ]

    if not words:
        return {
            'events': [],
            'internships': [],
        }

    event_query = Q()

    for word in words:
        event_query |= (
            Q(title__icontains=word)
            | Q(description__icontains=word)
            | Q(location__icontains=word)
        )

    events = Event.objects.filter(
        event_query,
        is_published=True,
    ).order_by('date').distinct()[:5]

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

    internships = Internship.objects.filter(
        internship_query,
        status='open',
    ).order_by(
        '-published_at',
        '-created_at'
    ).distinct()[:5]

    return {
        'events': [
            {
                'title': event.title,
                'description': event.description,
                'date': event.date.isoformat(),
                'location': event.location,
            }
            for event in events
        ],

        'internships': [
            {
                'company': internship.company_name,
                'position': internship.position,
                'description': internship.description,
                'eligibility': internship.eligibility,
                'required_skills': internship.required_skills,
                'location': internship.location,
                'stipend': internship.stipend,
                'deadline': (
                    internship.application_deadline.isoformat()
                    if internship.application_deadline else None
                ),
                'application_url': internship.application_url,
                'application_instructions': (
                    internship.application_instructions
                ),
            }
            for internship in internships
        ],
    }
