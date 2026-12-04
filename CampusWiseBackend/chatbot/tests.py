from datetime import date, datetime, time, timedelta
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone

from core.models import Event, User
from chatbot.campus_retrieval import (
    search_campus_information,
    search_events,
)


class EventRetrievalTests(TestCase):
    def test_tomorrow_and_explicit_date_queries_use_dhaka_day_boundaries(self):
        local_timezone = timezone.get_current_timezone()
        target_day = date(2026, 12, 6)
        now = timezone.make_aware(
            datetime.combine(date(2026, 12, 5), time(12)),
            local_timezone,
        )
        starts_at = timezone.make_aware(
            datetime.combine(target_day, time(9)),
            local_timezone,
        )
        ends_at = starts_at + timedelta(hours=2)
        admin = User.objects.create_user(
            student_id='chatbot-event-admin',
            email='chatbot-event-admin@diu.edu.bd',
            password='adminpassword123',
            role='admin',
        )
        Event.objects.create(
            title='December Tech Talk',
            description='A student event',
            date=starts_at,
            ends_at=ends_at,
            location='DIU Campus',
            is_published=True,
            approved_by=admin,
            approved_at=now,
        )
        Event.objects.create(
            title='Old 2022 event',
            description='Archived',
            date=timezone.make_aware(
                datetime(2022, 12, 6, 9),
                local_timezone,
            ),
            is_published=True,
            approved_by=admin,
            approved_at=now,
        )
        Event.objects.create(
            title='Unapproved December event',
            description='Not student-visible',
            date=starts_at,
            is_published=True,
        )

        with (
            patch('chatbot.campus_retrieval.timezone.now', return_value=now),
            patch(
                'chatbot.campus_retrieval.timezone.localdate',
                return_value=date(2026, 12, 5),
            ),
        ):
            expected = ['December Tech Talk']
            self.assertEqual(
                [event['title'] for event in search_events('কালকে কী ইভেন্ট আছে')],
                expected,
            )
            self.assertEqual(
                [
                    event['title']
                    for event in search_events('What events on 6 December 2026?')
                ],
                expected,
            )
            self.assertEqual(
                [
                    event['title']
                    for event in search_events('What events are happening tomorrow?')
                ],
                expected,
            )
            self.assertEqual(
                search_campus_information(
                    'কালকে কী ইভেন্ট আছে',
                    is_student=False,
                    topic='events',
                )['events'],
                [],
            )
            self.assertEqual(
                len(search_campus_information(
                    'কালকে কী ইভেন্ট আছে',
                    is_student=True,
                    topic='events',
                )['events']),
                1,
            )
