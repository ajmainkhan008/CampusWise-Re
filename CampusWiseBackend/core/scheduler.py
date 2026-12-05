
import logging
import os

from apscheduler.schedulers.background import BackgroundScheduler
from django.conf import settings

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
        timezone=settings.TIME_ZONE
    )

    from core.internschedulertasks import sync_gmail_internships

    scheduler.add_job(
        sync_gmail_internships,
        trigger='interval',
        hours=12,
        id='gmail_internship_sync',
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )

    scheduler.start()

    print(
        '\n============================================'
        '\nCampusWise Gmail Scheduler Started!'
        '\nAutomatic Gmail synchronization: Every 12 hours'
        '\nNext scheduled execution: 12 hours after startup'
        '\n============================================\n',
        flush=True
    )
