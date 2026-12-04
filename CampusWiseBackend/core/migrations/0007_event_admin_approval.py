import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models
from django.db.models import F


def mark_previously_published_events_approved(apps, schema_editor):
    Event = apps.get_model('core', 'Event')
    Event.objects.filter(
        is_published=True,
        approved_at__isnull=True,
    ).update(approved_at=F('created_at'))


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0006_event_collection_run_lock'),
    ]

    operations = [
        migrations.AddField(
            model_name='event',
            name='approved_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='event',
            name='approved_by',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='approved_events', to=settings.AUTH_USER_MODEL),
        ),
        migrations.AddField(
            model_name='eventimportdraft',
            name='rejection_reason',
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name='event',
            name='location',
            field=models.CharField(default='DIU Campus', max_length=200),
        ),
        migrations.AlterField(
            model_name='event',
            name='is_published',
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(
            mark_previously_published_events_approved,
            migrations.RunPython.noop,
        ),
    ]
