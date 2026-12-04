from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0005_collectionlog_eventimportdraft_and_more'),
    ]

    operations = [
        migrations.AddConstraint(
            model_name='collectionlog',
            constraint=models.UniqueConstraint(condition=models.Q(('source_name', 'Admin-triggered event collection'), ('status', 'running')), fields=('source_name',), name='uniq_active_event_collection_run'),
        ),
    ]
