
import { useEffect, useState } from 'react'
import api from '../services/api'

function AdminEvents() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const emptyForm = {
    title: '',
    description: '',
    date: '',
    location: '',
    visibility: 'students',
    is_published: true,
  }

  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    fetchEvents()
  }, [])

  const fetchEvents = async () => {
    try {
      setLoading(true)
      const response = await api.get('/events/admin/')
      setEvents(response.data)
      setError('')
    } catch (err) {
      setError('Could not load events. Please try again.')
    } finally {
      setLoading(false)
    }
  }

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
      !form.date ||
      !form.location.trim()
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
        location: form.location.trim(),
        date: new Date(form.date).toISOString(),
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
      setError(
        err.response?.data
          ? JSON.stringify(err.response.data)
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (event) => {
    const localDate = new Date(event.date)

    const formattedDate = new Date(
      localDate.getTime() - localDate.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16)

    setForm({
      title: event.title,
      description: event.description,
      date: formattedDate,
      location: event.location,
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
    } catch (err) {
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
    } catch (err) {
      setError('Could not update event status.')
    }
  }

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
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
                Location *
              </label>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                required
                maxLength={200}
                placeholder="Enter event location"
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
