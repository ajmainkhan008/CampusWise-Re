
import { useEffect, useState } from 'react'
import api from '../services/api'

function AdminEvents() {
  const [events, setEvents] = useState([])
  const [drafts, setDrafts] = useState([])
  const [collectionLogs, setCollectionLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [collecting, setCollecting] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [postText, setPostText] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [source, setSource] = useState('manual')

  const emptyForm = {
    title: '',
    description: '',
    date: '',
    ends_at: '',
    location: 'DIU Campus',
    registration_url: '',
    visibility: 'students',
    is_published: true,
  }

  const [form, setForm] = useState(emptyForm)

  const formatApiError = (err, fallback) => {
    const data = err.response?.data
    if (typeof data === 'string') return data
    if (data && typeof data === 'object') {
      const messages = Object.values(data).flat().filter(Boolean)
      if (messages.length) return messages.join(' ')
    }
    return fallback
  }

  const toLocalInput = (date) => {
    if (!date) return ''
    const localDate = new Date(date)
    return new Date(
      localDate.getTime() - localDate.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16)
  }

  useEffect(() => {
    let active = true
    const loadEventsAdmin = async () => {
      try {
        const [eventResponse, draftResponse, logResponse] = await Promise.all([
          api.get('/events/admin/'),
          api.get('/events/admin/drafts/'),
          api.get('/events/admin/collect/'),
        ])
        if (!active) return
        setEvents(eventResponse.data)
        const toInputValue = (value) => {
          if (!value) return ''
          const localDate = new Date(value)
          return new Date(
            localDate.getTime() - localDate.getTimezoneOffset() * 60000
          ).toISOString().slice(0, 16)
        }
        setDrafts(draftResponse.data.map((draft) => ({
          ...draft,
          date: toInputValue(draft.date),
          ends_at: toInputValue(draft.ends_at),
        })))
        setCollectionLogs(logResponse.data)
        setError('')
      } catch (err) {
        if (active) {
          const data = err.response?.data
          const messages = data && typeof data === 'object'
            ? Object.values(data).flat().filter(Boolean)
            : []
          setError(
            (typeof data === 'string' && data) ||
            messages.join(' ') ||
            'Could not load event management data.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadEventsAdmin()
    return () => {
      active = false
    }
  }, [])

  const fetchEvents = async () => {
    try {
      setLoading(true)
      const response = await api.get('/events/admin/')
      setEvents(response.data)
      setError('')
    } catch {
      setError('Could not load events. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const fetchDrafts = async () => {
    try {
      const response = await api.get('/events/admin/drafts/')
      setDrafts(response.data.map(toDraftForm))
    } catch (err) {
      setError(formatApiError(err, 'Could not load event drafts.'))
    }
  }

  const toDraftForm = (draft) => ({
    ...draft,
    date: toLocalInput(draft.date),
    ends_at: toLocalInput(draft.ends_at),
  })

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target

    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.date
    ) {
      setError('Please fill in all required fields.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        date: new Date(form.date).toISOString(),
        ends_at: form.ends_at
          ? new Date(form.ends_at).toISOString()
          : null,
        location: form.location.trim() || 'DIU Campus',
        registration_url: form.registration_url.trim(),
      }

      if (editingId) {
        await api.patch(`/events/admin/${editingId}/`, payload)
        setSuccess('Event updated successfully.')
      } else {
        await api.post('/events/admin/', payload)
        setSuccess('Event created successfully.')
      }

      setForm(emptyForm)
      setEditingId(null)

      await fetchEvents()
    } catch (err) {
      setError(formatApiError(err, 'Something went wrong. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (event) => {
    setForm({
      title: event.title,
      description: event.description,
      date: toLocalInput(event.date),
      ends_at: toLocalInput(event.ends_at),
      location: event.location,
      registration_url: event.registration_url || '',
      visibility: event.visibility,
      is_published: event.is_published,
    })

    setEditingId(event.id)
    setError('')
    setSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this event? This action cannot be undone.'
    )

    if (!confirmed) return

    try {
      await api.delete(`/events/admin/${id}/`)
      setSuccess('Event deleted successfully.')
      await fetchEvents()
    } catch {
      setError('Could not delete event.')
    }
  }

  const togglePublish = async (event) => {
    try {
      await api.patch(`/events/admin/${event.id}/`, {
        is_published: !event.is_published,
      })

      setSuccess(
        event.is_published
          ? 'Event unpublished successfully.'
          : 'Event published successfully.'
      )

      await fetchEvents()
    } catch {
      setError('Could not update event status.')
    }
  }

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  const collectEvents = async () => {
    setCollecting(true)
    setError('')
    setSuccess('')
    try {
      const response = await api.post('/events/admin/collect/')
      setCollectionLogs((previous) => [...response.data, ...previous])
      setSuccess('Facebook collection finished. Review the log below.')
    } catch (err) {
      setError(formatApiError(err, 'Could not collect public Facebook posts.'))
    } finally {
      setCollecting(false)
    }
  }

  const importPastedPost = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      const response = await api.post('/events/admin/drafts/', {
        raw_text: postText,
        source,
        source_url: sourceUrl,
      })
      setDrafts((previous) => [toDraftForm(response.data), ...previous])
      setPostText('')
      setSourceUrl('')
      setSuccess('Post saved as a pending event draft.')
    } catch (err) {
      setError(formatApiError(err, 'Could not create an event draft.'))
    }
  }

  const updateDraftField = (draftId, field, value) => {
    setDrafts((previous) =>
      previous.map((draft) =>
        draft.id === draftId ? { ...draft, [field]: value } : draft
      )
    )
  }

  const draftPayload = (draft) => ({
    title: draft.title.trim(),
    description: draft.description.trim(),
    date: draft.date ? new Date(draft.date).toISOString() : null,
    ends_at: draft.ends_at
      ? new Date(draft.ends_at).toISOString()
      : null,
    location: draft.location.trim() || 'DIU Campus',
    registration_url: draft.registration_url.trim(),
  })

  const saveDraft = async (draft) => {
    try {
      const response = await api.patch(
        `/events/admin/drafts/${draft.id}/`,
        draftPayload(draft)
      )
      setDrafts((previous) =>
        previous.map((item) =>
          item.id === draft.id ? toDraftForm(response.data) : item
        )
      )
      setSuccess('Event draft saved.')
      return true
    } catch (err) {
      setError(formatApiError(err, 'Could not save event draft.'))
      return false
    }
  }

  const approveDraft = async (draft) => {
    setError('')
    const saved = await saveDraft(draft)
    if (!saved) return
    try {
      await api.post(`/events/admin/drafts/${draft.id}/approve/`)
      setSuccess('Event approved and published for students.')
      await Promise.all([fetchDrafts(), fetchEvents()])
    } catch (err) {
      setError(formatApiError(err, 'Could not approve this event.'))
    }
  }

  const rejectDraft = async (draftId) => {
    try {
      await api.post(`/events/admin/drafts/${draftId}/reject/`)
      setSuccess('Event draft rejected.')
      await fetchDrafts()
    } catch (err) {
      setError(formatApiError(err, 'Could not reject this event.'))
    }
  }

  return (
    <div className="mx-auto max-w-6xl">

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Manage Events
        </h2>
        <p className="mt-2 text-gray-500 dark:text-gray-400">
          Create and manage campus events for students.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
          {success}
        </div>
      )}

      <section className="mb-10 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">

        <h3 className="mb-6 text-lg font-semibold text-gray-900 dark:text-white">
          {editingId ? 'Edit Event' : 'Create New Event'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Event Title *
            </label>
            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              maxLength={200}
              placeholder="Enter event title"
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-gray-500 dark:focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Description *
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              required
              rows={4}
              placeholder="Describe the event..."
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-gray-500 dark:focus:ring-blue-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Date and Time *
              </label>
              <input
                type="datetime-local"
                name="date"
                value={form.date}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Ends At
              </label>
              <input
                type="datetime-local"
                name="ends_at"
                value={form.ends_at}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-gray-500 dark:focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Location
              </label>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                maxLength={200}
                placeholder="DIU Campus"
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-gray-500 dark:focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Registration Link
              </label>
              <input
                type="url"
                name="registration_url"
                value={form.registration_url}
                onChange={handleChange}
                maxLength={500}
                placeholder="https://..."
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-gray-500 dark:focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Visibility
            </label>
            <select
              name="visibility"
              value={form.visibility}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-900"
            >
              <option value="students">Students Only</option>
              <option value="public">Public</option>
            </select>
          </div>

          <label className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              name="is_published"
              checked={form.is_published}
              onChange={handleChange}
              className="h-4 w-4 accent-blue-600"
            />
            Publish this event immediately
          </label>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Event'
                  : 'Create Event'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg bg-gray-200 px-6 py-3 text-gray-700 transition hover:bg-gray-300 dark:bg-slate-700 dark:text-gray-200 dark:hover:bg-slate-600"
              >
                Cancel
              </button>
            )}
          </div>

        </form>
      </section>

      <section className="mb-10 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Collect and Import Event Posts
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Checks the public SWE, SEC, and DIU Facebook pages without API
              tokens. Facebook may block unauthenticated access.
            </p>
          </div>
          <button
            type="button"
            onClick={collectEvents}
            disabled={collecting}
            className="rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {collecting ? 'Collecting...' : 'Collect Events Now'}
          </button>
        </div>

        <form onSubmit={importPastedPost} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Post Source
              </label>
              <select
                value={source}
                onChange={(event) => setSource(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="manual">Manual / Pasted Post</option>
                <option value="swe">SWE Facebook</option>
                <option value="sec">SEC Facebook</option>
                <option value="diu">DIU Facebook</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Post Link
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(event) => setSourceUrl(event.target.value)}
                placeholder="https://www.facebook.com/..."
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 placeholder-gray-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Pasted Post Text
            </label>
            <textarea
              rows={4}
              value={postText}
              onChange={(event) => setPostText(event.target.value)}
              placeholder="Paste the public event post text here..."
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 placeholder-gray-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={!postText.trim()}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            Save Pasted Post as Draft
          </button>
        </form>

        {collectionLogs.length > 0 && (
          <div className="mt-6">
            <h4 className="mb-2 font-semibold text-gray-800 dark:text-gray-200">
              Collection Log
            </h4>
            <ul className="space-y-2">
              {collectionLogs.slice(0, 9).map((log) => (
                <li
                  key={log.id}
                  className="rounded-lg bg-gray-50 px-4 py-3 text-sm dark:bg-slate-800"
                >
                  <span className="font-semibold uppercase">{log.source}</span>
                  {' · '}
                  <span>{log.status}</span>
                  {' — '}
                  <span>{log.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mb-10">
        <h3 className="mb-5 text-lg font-semibold text-gray-900 dark:text-white">
          Imported Event Drafts ({drafts.length})
        </h3>
        {drafts.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500 dark:border-slate-800 dark:bg-slate-900 dark:text-gray-400">
            No imported event drafts to review.
          </div>
        ) : (
          <div className="space-y-4">
            {drafts.map((draft) => (
              <article
                key={draft.id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    {draft.title || 'Untitled event draft'}
                  </h4>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    {draft.status}
                  </span>
                </div>
                {draft.status === 'pending' ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      <input
                        value={draft.title}
                        onChange={(event) => updateDraftField(draft.id, 'title', event.target.value)}
                        maxLength={200}
                        placeholder="Event title"
                        className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <input
                        type="datetime-local"
                        value={draft.date}
                        onChange={(event) => updateDraftField(draft.id, 'date', event.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <input
                        type="datetime-local"
                        value={draft.ends_at}
                        onChange={(event) => updateDraftField(draft.id, 'ends_at', event.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <input
                        value={draft.location}
                        onChange={(event) => updateDraftField(draft.id, 'location', event.target.value)}
                        placeholder="DIU Campus"
                        className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <input
                        type="url"
                        value={draft.registration_url}
                        onChange={(event) => updateDraftField(draft.id, 'registration_url', event.target.value)}
                        placeholder="Registration link (optional)"
                        className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <textarea
                      rows={4}
                      value={draft.description}
                      onChange={(event) => updateDraftField(draft.id, 'description', event.target.value)}
                      placeholder="Event description"
                      className="mt-4 w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <details className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                      <summary className="cursor-pointer">Original cleaned post text</summary>
                      <p className="mt-2 whitespace-pre-wrap">{draft.raw_text}</p>
                    </details>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => saveDraft(draft)}
                        className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 dark:bg-slate-700 dark:text-gray-100"
                      >
                        Save Draft
                      </button>
                      <button
                        type="button"
                        onClick={() => approveDraft(draft)}
                        className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
                      >
                        Approve &amp; Publish
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectDraft(draft.id)}
                        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                      >
                        Reject
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    <p>{draft.description}</p>
                    {draft.rejection_reason && <p className="mt-2">{draft.rejection_reason}</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section>

        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Existing Events ({events.length})
          </h3>

          <button
            onClick={fetchEvents}
            className="text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-cyan-400 dark:hover:text-cyan-300"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-gray-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-gray-400">
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-gray-500 dark:text-gray-400">
              No events have been created yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <div
                key={event.id}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-5 md:flex-row md:justify-between">

                  <div className="flex-1">

                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                        {event.title}
                      </h4>

                      <span
                        className={`rounded-full px-3 py-1 text-xs ${
                          event.is_published
                            ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300'
                        }`}
                      >
                        {event.is_published ? 'Published' : 'Unpublished'}
                      </span>

                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        {event.visibility === 'students'
                          ? 'Students Only'
                          : 'Public'}
                      </span>
                    </div>

                    <p className="mb-3 whitespace-pre-wrap text-sm text-gray-600 dark:text-gray-300">
                      {event.description}
                    </p>

                    <div className="space-y-1 text-sm text-gray-500 dark:text-gray-400">
                      <p>📅 {formatDate(event.date)}</p>
                      <p>📍 {event.location}</p>
                    </div>

                  </div>

                  <div className="flex flex-wrap gap-2 md:flex-col">

                    <button
                      onClick={() => handleEdit(event)}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition hover:bg-blue-700"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => togglePublish(event)}
                      className="rounded-lg bg-gray-100 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-200 dark:bg-slate-800 dark:text-gray-300 dark:hover:bg-slate-700"
                    >
                      {event.is_published ? 'Unpublish' : 'Publish'}
                    </button>

                    <button
                      onClick={() => handleDelete(event.id)}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white transition hover:bg-red-700"
                    >
                      Delete
                    </button>

                  </div>

                </div>
              </div>
            ))}
          </div>
        )}

      </section>

    </div>
  )
}

export default AdminEvents
