
from django.contrib import admin, messages

from .models import Document, DocumentChunk
from .services import process_document


class DocumentChunkInline(admin.TabularInline):
    model = DocumentChunk
    extra = 0
    readonly_fields = ('chunk_index', 'page_number', 'content')
    can_delete = False


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ('title', 'status', 'uploaded_by', 'uploaded_at')
    list_filter = ('status', 'uploaded_at')
    search_fields = ('title',)

    readonly_fields = (
        'uploaded_at',
        'status',
        'error_message',
    )

    inlines = [DocumentChunkInline]

    def save_model(self, request, obj, form, change):
        is_new = not change
        file_changed = 'file' in form.changed_data if change else True

        super().save_model(request, obj, form, change)

        if is_new or file_changed or obj.status in ('pending', 'failed'):
            try:
                chunk_count = process_document(obj)

                messages.success(
                    request,
                    f'PDF processed successfully. {chunk_count} chunks created.'
                )

            except Exception as error:
                messages.error(
                    request,
                    f'PDF processing failed: {error}'
                )


@admin.register(DocumentChunk)
class DocumentChunkAdmin(admin.ModelAdmin):
    list_display = ('document', 'chunk_index', 'page_number')
    search_fields = ('document__title', 'content')

    readonly_fields = (
        'document',
        'content',
        'embedding',
        'page_number',
        'chunk_index',
    )
