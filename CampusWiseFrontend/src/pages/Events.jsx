import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'

function Events() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [accessDenied, setAccessDenied] = useState(false)

  useEffect(() => {
    let active = true
    const fetchEvents = async () => {
      setError('')
      try {
        const response = await api.get('/events/')
        if (active) setEvents(response.data)
      } catch (err) {
        if (!active) return
        if ([401, 403].includes(err.response?.status)) {
          setAccessDenied(true)
          setError('Campus events are available to student accounts only.')
        } else {
          setError('Could not load campus events. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchEvents()
    const timer = window.setInterval(fetchEvents, 60000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const formatDate = (date) => new Date(date).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  })

  const isDateOver = (event) => {
    return event.date_over
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm md:px-10">
        <Link to="/dashboard" className="hover:opacity-90">
          <CampusWiseLogo size="sm" showTagline={false} />
        </Link>
        <Link
          to="/dashboard"
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          ← Dashboard
        </Link>
      </nav>

      <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
        <header className="mb-8 rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-800 p-8 text-white shadow-md">
          <h1 className="text-3xl font-extrabold tracking-tight">Campus Events</h1>
          <p className="mt-2 text-blue-100">
            Admin-approved events happening at DIU.
          </p>
        </header>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
            {accessDenied && (
              <Link to="/" className="ml-2 font-semibold underline">
                Sign in
              </Link>
            )}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            No current or upcoming events are available.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => {
              const dateOver = isDateOver(event)
              const endDetails = event.ends_at
                ? `Ended ${formatDate(event.ends_at)}. This event will leave the active list after 24 hours.`
                : `Event date passed ${formatDate(event.date)}. This event will leave the active list after 24 hours.`
              return (
                <article
                  key={event.id}
                  className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
                >
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold text-gray-900">
                      {event.title}
                    </h2>
                    {dateOver && (
                      <span
                        title={endDetails}
                        className="cursor-help rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700"
                      >
                        Date Over
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-gray-700">
                    {event.description}
                  </p>
                  <div className="mt-4 space-y-1 text-sm text-gray-600">
                    <p>📅 {formatDate(event.date)}</p>
                    {event.ends_at && <p>⏰ Ends {formatDate(event.ends_at)}</p>}
                    <p>📍 {event.location || 'DIU Campus'}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!dateOver && event.registration_url && (
                      <a
                        href={event.registration_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        Register
                      </a>
                    )}
                    <a
                      href="https://www.facebook.com/share/1EtJPydCbn/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex rounded-lg bg-blue-100 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-200"
                    >
                      Facebook
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

export default Events
