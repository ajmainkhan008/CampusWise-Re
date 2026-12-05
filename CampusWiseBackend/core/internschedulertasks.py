
import logging

from django.contrib.auth import get_user_model
from django.db.models import Q
from django_apscheduler.util import close_old_connections

from services.gmail_sync import (
    sync_gmail_internships as run_gmail_sync,
)

logger = logging.getLogger(__name__)


@close_old_connections
def sync_gmail_internships():
    """
    Automatically synchronize DIU SWE mailing-list internships.

    This function is called by APScheduler every 12 hours.
    """

    logger.info(
        'Starting scheduled Gmail internship synchronization.'
    )

    User = get_user_model()

    admin_user = User.objects.filter(
        Q(role='admin') | Q(is_superuser=True)
    ).order_by('id').first()

    if not admin_user:
        logger.warning(
            'Scheduled Gmail sync skipped: '
            'no admin or superuser account was found.'
        )
        return

    try:
        result = run_gmail_sync(admin_user)

        logger.info(
            'Scheduled Gmail synchronization completed: %s',
            result
        )

    except FileNotFoundError:
        logger.error(
            'Scheduled Gmail sync skipped: Gmail is not connected.'
        )

    except Exception:
        logger.exception(
            'Scheduled Gmail synchronization failed.'
        )
