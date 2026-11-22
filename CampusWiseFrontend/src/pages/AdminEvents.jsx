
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

    if (!form.title.trim() || !form.description.trim() ||
        !form.date || !form.location.trim()) {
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
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        Loading events...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">

      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold">
            CampusWise <span className="text-blue-400">Admin</span>
          </h1>
          <p className="text-sm text-gray-400">Event Management</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => navigate('/admin')}
            className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-sm"
          >
            Dashboard
          </button>

          <button
            onClick={logout}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">

        <div className="mb-8">
          <h2 className="text-2xl font-bold">Manage Events</h2>
          <p className="text-gray-400 mt-2">
            Create and manage campus events for students.
          </p>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-5 p-4 rounded-lg bg-red-900/40 border border-red-700 text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 p-4 rounded-lg bg-green-900/40 border border-green-700 text-green-300">
            {success}
          </div>
        )}

        {/* Event Form */}
        <section className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-10">
          <h3 className="text-lg font-semibold mb-6">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm text-gray-300 mb-2">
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
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Description *
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={4}
                placeholder="Describe the event..."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Date and Time *
                </label>
                <input
                  type="datetime-local"
                  name="date"
                  value={form.date}
                  onChange={handleChange}
                  required
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-2">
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
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Visibility
              </label>
              <select
                name="visibility"
                value={form.visibility}
                onChange={handleChange}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="students">Students Only</option>
                <option value="public">Public</option>
              </select>
            </div>

            <label className="flex items-center gap-3 text-sm text-gray-300">
              <input
                type="checkbox"
                name="is_published"
                checked={form.is_published}
                onChange={handleChange}
                className="w-4 h-4 accent-blue-500"
              />
              Publish this event immediately
            </label>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-3 rounded-lg font-medium"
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
                  className="bg-gray-700 hover:bg-gray-600 px-6 py-3 rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>

          </form>
        </section>

        {/* Events List */}
        <section>
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-lg font-semibold">
              Existing Events ({events.length})
            </h3>

            <button
              onClick={fetchEvents}
              className="text-sm text-blue-400 hover:text-blue-300"
            >
              Refresh
            </button>
          </div>

          {events.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-10 text-center">
              <p className="text-gray-400">No events have been created yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="bg-gray-900 border border-gray-800 rounded-xl p-5"
                >
                  <div className="flex flex-col md:flex-row md:justify-between gap-5">

                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <h4 className="text-lg font-semibold">
                          {event.title}
                        </h4>

                        <span className={`text-xs px-3 py-1 rounded-full ${
                          event.is_published
                            ? 'bg-green-900/50 text-green-300'
                            : 'bg-yellow-900/50 text-yellow-300'
                        }`}>
                          {event.is_published ? 'Published' : 'Unpublished'}
                        </span>

                        <span className="text-xs px-3 py-1 rounded-full bg-blue-900/50 text-blue-300">
                          {event.visibility === 'students'
                            ? 'Students Only'
                            : 'Public'}
                        </span>
                      </div>

                      <p className="text-gray-400 text-sm mb-3 whitespace-pre-wrap">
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
                        className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => togglePublish(event)}
                        className="bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg text-sm"
                      >
                        {event.is_published ? 'Unpublish' : 'Publish'}
                      </button>

                      <button
                        onClick={() => handleDelete(event.id)}
                        className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm"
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
