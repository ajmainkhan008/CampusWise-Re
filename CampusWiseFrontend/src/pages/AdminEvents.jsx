
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'

function AdminEvents() {
  const navigate = useNavigate()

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
    checkAdmin()
  }, [])

  const checkAdmin = async () => {
    try {
      const response = await api.get('/auth/me/')
      const user = response.data

      if (user.role !== 'admin' && user.is_superuser !== true) {
        navigate('/dashboard')
        return
      }

      await fetchEvents()
    } catch (err) {
      localStorage.removeItem('access')
      localStorage.removeItem('refresh')
      localStorage.removeItem('student_id')
      navigate('/')
    } finally {
      setLoading(false)
    }
  }

  const fetchEvents = async () => {
    try {
      const response = await api.get('/events/admin/')
      setEvents(response.data)
      setError('')
    } catch (err) {
      setError('Could not load events. Please try again.')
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

      resetForm()
      setSuccess(
        editingId
          ? 'Event updated successfully.'
          : 'Event created successfully.'
      )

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

  const logout = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-700">
        Loading events...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">

      <header className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            CampusWise <span className="text-blue-600">Admin</span>
          </h1>
          <p className="text-sm text-gray-500">Event Management</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => navigate('/admin')}
            className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium transition"
          >
            Dashboard
          </button>

          <button
            onClick={logout}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">
            Manage Events
          </h2>
          <p className="text-gray-500 mt-2">
            Create and manage campus events for students.
          </p>
        </div>

        {error && (
          <div className="mb-5 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 p-4 rounded-lg bg-green-50 border border-green-200 text-green-700">
            {success}
          </div>
        )}

        <section className="bg-white border border-gray-200 rounded-xl p-6 mb-10 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-6">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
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
                className="w-full bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description *
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={4}
                placeholder="Describe the event..."
                className="w-full bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date and Time *
                </label>
                <input
                  type="datetime-local"
                  name="date"
                  value={form.date}
                  onChange={handleChange}
                  required
                  className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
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
                  className="w-full bg-white text-gray-900 placeholder-gray-400 border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Visibility
              </label>
              <select
                name="visibility"
                value={form.visibility}
                onChange={handleChange}
                className="w-full bg-white text-gray-900 border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="students">Students Only</option>
                <option value="public">Public</option>
              </select>
            </div>

            <label className="flex items-center gap-3 text-sm text-gray-700">
              <input
                type="checkbox"
                name="is_published"
                checked={form.is_published}
                onChange={handleChange}
                className="w-4 h-4 accent-blue-600"
              />
              Publish this event immediately
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-6 py-3 rounded-lg font-medium transition"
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
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-3 rounded-lg transition"
                >
                  Cancel
                </button>
              )}
            </div>

          </form>
        </section>

        <section>
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-lg font-semibold text-gray-900">
              Existing Events ({events.length})
            </h3>

            <button
              onClick={fetchEvents}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Refresh
            </button>
          </div>

          {events.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center shadow-sm">
              <p className="text-gray-500">
                No events have been created yet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
                >
                  <div className="flex flex-col md:flex-row md:justify-between gap-5">

                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <h4 className="text-lg font-semibold text-gray-900">
                          {event.title}
                        </h4>

                        <span className={`text-xs px-3 py-1 rounded-full ${
                          event.is_published
                            ? 'bg-green-100 text-green-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}>
                          {event.is_published ? 'Published' : 'Unpublished'}
                        </span>

                        <span className="text-xs px-3 py-1 rounded-full bg-blue-100 text-blue-700">
                          {event.visibility === 'students'
                            ? 'Students Only'
                            : 'Public'}
                        </span>
                      </div>

                      <p className="text-gray-600 text-sm mb-3 whitespace-pre-wrap">
                        {event.description}
                      </p>

                      <div className="text-sm text-gray-500 space-y-1">
                        <p>📅 {formatDate(event.date)}</p>
                        <p>📍 {event.location}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap md:flex-col gap-2">
                      <button
                        onClick={() => handleEdit(event)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => togglePublish(event)}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm transition"
                      >
                        {event.is_published ? 'Unpublish' : 'Publish'}
                      </button>

                      <button
                        onClick={() => handleDelete(event.id)}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm transition"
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

      </main>
    </div>
  )
}

export default AdminEvents
