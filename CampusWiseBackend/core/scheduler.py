
import logging
import os

from apscheduler.schedulers.background import BackgroundScheduler
from django.conf import settings
from django_apscheduler.jobstores import DjangoJobStore

logger = logging.getLogger(__name__)

scheduler = None


def start():
    global scheduler

    # Prevent duplicate schedulers with Django's auto-reloader.
    if settings.DEBUG and os.environ.get('RUN_MAIN') != 'true':
        return

    # Prevent starting the scheduler more than once.
    if scheduler and scheduler.running:
        return

    scheduler = BackgroundScheduler(
        jobstores={'default': DjangoJobStore()},
        timezone=settings.TIME_ZONE,
    )

    from core.internschedulertasks import sync_gmail_internships
    from core.event_import import collect_configured_facebook_page

    scheduler.add_job(
        sync_gmail_internships,
        trigger='interval',
        hours=12,
        id='gmail_internship_sync',
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    scheduler.add_job(
        collect_configured_facebook_page,
        trigger='interval',
        hours=24,
        id='facebook_event_collection',
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )

    scheduler.start()

    print(
        '\n============================================'
        '\nCampusWise Scheduler Started!'
        '\nAutomatic Gmail synchronization: Every 12 hours'
        '\nAutomatic configured Facebook page collection: Every 24 hours'
        '\n============================================\n',
        flush=True
    )
