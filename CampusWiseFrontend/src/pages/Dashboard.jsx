import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import ThemeToggle from '../components/ThemeToggle'
import { days, sections, labSections, getStudentRoutine, enrichRoutineCourses } from '../routine/RoutineData'


// Lightweight SVG navigation icons: no extra npm dependency required.
function UiIcon({ name, size = 21, strokeWidth = 1.9, className = '' }) {
  const shared = { fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' }
  const paths = {
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <><path d="M5 5l14 14M19 5L5 19" /></>,
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>,
    routine: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M7 14h4M7 17h7" /></>,
    ai: <><rect x="5" y="7" width="14" height="13" rx="3" /><path d="M12 3v4M9 3h6M2 12v4M22 12v4" /><circle cx="9" cy="13" r="1" /><circle cx="15" cy="13" r="1" /><path d="M9 17c2 1.5 4 1.5 6 0" /></>,
    internship: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13c6 4 12 4 18 0M12 13v3" /></>,
    events: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /><path d="m12 13 .9 2 2.1.3-1.5 1.5.4 2.2-1.9-1.1-1.9 1.1.4-2.2-1.5-1.5 2.1-.3z" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.5-7 8-7s8 2.6 8 7" /></>,
    admin: <><path d="m12 3 2 1 2.3-.4 1.1 2.1 2.1 1.1-.4 2.3 1 2-1 2 .4 2.3-2.1 1.1-1.1 2.1-2.3-.4-2 1-2-1-2.3.4-1.1-2.1-2.1-1.1.4-2.3-1-2 1-2-.4-2.3 2.1-1.1 1.1-2.1 2.3.4z" /><circle cx="12" cy="11" r="3" /></>,
    logout: <><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" /><path d="M13 8l4 4-4 4M8 12h9" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    chevron: <><path d="m9 5 7 7-7 7" /></>,
    sparkles: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7zM19 17l.6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6z" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={className} {...shared}>{paths[name] || paths.dashboard}</svg>
}

// These endpoints should match the API paths already used in Events.jsx and Internships.jsx.
// If your project uses different paths, change only these two constants.
const EVENTS_API = '/events/'
const INTERNSHIPS_API = '/internships/'

function extractItems(payload, collectionKey) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.results)) return payload.results
  if (Array.isArray(payload?.[collectionKey])) return payload[collectionKey]
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.results)) return payload.data.results
  if (Array.isArray(payload?.data?.[collectionKey])) return payload.data[collectionKey]
  return []
}

function dateFrom(value) {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function eventStart(event) {
  return dateFrom(event.start_datetime || event.start_date || event.event_date || event.date || event.starts_at || event.datetime)
}

function internshipPublished(item) {
  return dateFrom(item.published_at || item.created_at || item.posted_at || item.created || item.date_posted || item.date)
}

function readableDate(value) {
  const date = dateFrom(value)
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Date not specified'
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function resolveProfileSection(student) {
  const section = String(student?.section || '').trim().toUpperCase().replace(/\s+/g, '')
  const batch = String(student?.batch || '').trim().toUpperCase().replace(/\s+/g, '')
  if (!section) return ''
  if (sections.includes(section)) return section
  const combined = `${batch}-${section}`
  if (batch && sections.includes(combined)) return combined
  return '' // Never silently show another student's routine
}

function resolveProfileLab(student, section) {
  const desired = String(student?.lab_section || '').trim().toUpperCase().replace(/\s+/g, '')
  return (labSections[section] || []).find((lab) => lab.toUpperCase() === desired) || ''
}

function timeToMinutes(value) {
  const [h, m] = String(value || '0:0').split(':').map(Number)
  return h * 60 + m
}

function niceTime(time) {
  if (!time) return ''
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`
}

function SmallCalendar({ selected, onSelect }) {
  const [viewMonth, setViewMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1))
  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth()
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const numberOfDays = new Date(year, month + 1, 0).getDate()
  const cells = [...Array(firstDayOffset).fill(null), ...Array.from({ length: numberOfDays }, (_, i) => i + 1)]
  const today = new Date()
  const isSameDate = (day, date) => day === date.getDate() && month === date.getMonth() && year === date.getFullYear()

  return (
    <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 dark:bg-[#17243a] dark:ring-slate-700/70">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">
          {viewMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setViewMonth(new Date(year, month - 1, 1))} className="rounded-lg px-2 py-1 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-700">‹</button>
          <button type="button" aria-label="Next month" onClick={() => setViewMonth(new Date(year, month + 1, 1))} className="rounded-lg px-2 py-1 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-700">›</button>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-7 gap-y-2 text-center">
        {WEEKDAYS.map((day) => <span key={day} className="text-[10px] font-bold text-slate-400">{day[0]}</span>)}
        {cells.map((day, i) => day === null ? <span key={`empty-${i}`} /> : (
          <button
            key={day}
            type="button"
            onClick={() => onSelect(new Date(year, month, day))}
            aria-label={`${day} ${viewMonth.toLocaleDateString('en-US', { month: 'long' })} ${year}`}
            aria-pressed={isSameDate(day, selected)}
            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition ${isSameDate(day, selected) ? 'bg-blue-600 text-white shadow-md shadow-blue-200 dark:shadow-none' : isSameDate(day, today) ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200' : 'text-slate-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-slate-700'}`}
          >{day}</button>
        ))}
      </div>
      <button type="button" onClick={() => { const now = new Date(); setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1)); onSelect(now) }} className="mt-4 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-300">Jump to today</button>
    </section>
  )
}

export default function Dashboard() {
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [events, setEvents] = useState([])
  const [internships, setInternships] = useState([])
  const [updatesLoading, setUpdatesLoading] = useState(true)
  const [updatesErrors, setUpdatesErrors] = useState({ events: '', internships: '' })


  useEffect(() => {
    let active = true
    const fetchStudent = async () => {
      try {
        const response = await api.get('/auth/me/')
        if (active) setStudent(response.data)
      } catch (err) {
        if (active) setError(err?.response?.status === 401 ? 'Your session expired. Please log in again.' : 'Could not load student information.')
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchStudent()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const loadCampusUpdates = async () => {
      // Fetch independently: one failed service must not hide the other list.
      const [eventsResult, internshipsResult] = await Promise.allSettled([
        api.get(EVENTS_API),
        api.get(INTERNSHIPS_API),
      ])
      if (!active) return
      const failures = { events: '', internships: '' }
      if (eventsResult.status === 'fulfilled') {
        setEvents(extractItems(eventsResult.value.data, 'events'))
      } else {
        failures.events = 'Unable to load events. Please check the Events API.'
      }
      if (internshipsResult.status === 'fulfilled') {
        setInternships(extractItems(internshipsResult.value.data, 'internships'))
      } else {
        failures.internships = 'Unable to load internships. Please check the Internships API.'
      }
      setUpdatesErrors(failures)
      setUpdatesLoading(false)
    }
    loadCampusUpdates()
    return () => { active = false }
  }, [])

  const fullName = `${student?.first_name || ''} ${student?.last_name || ''}`.trim() || student?.student_id || 'Student'
  const studentSection = resolveProfileSection(student)
  const studentLab = resolveProfileLab(student, studentSection)
  const profileHasSection = Boolean(student?.section)

  const routine = useMemo(() => {
    if (!studentSection) return []
    return enrichRoutineCourses(getStudentRoutine(studentSection, studentLab) || [])
  }, [studentSection, studentLab])

  const selectedDay = selectedDate.toLocaleDateString('en-US', { weekday: 'long' })
  const selectedClasses = useMemo(() => routine.filter((item) => item.day === selectedDay).sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)), [routine, selectedDay])
  const searchTerm = search.trim().toLowerCase()
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const upcomingEvents = events
    .filter((event) => event && typeof event === 'object' && eventStart(event) && eventStart(event) >= todayStart && !['rejected', 'pending', 'draft', 'cancelled', 'canceled'].includes(String(event.status || event.approval_status || '').toLowerCase()))
    .filter((event) => `${event.title || event.name || ''} ${event.location || event.venue || ''}`.toLowerCase().includes(searchTerm))
    .sort((a, b) => eventStart(a) - eventStart(b))
    .slice(0, 3)
  const recentInternships = internships
    .filter((item) => item && typeof item === 'object' && !['rejected', 'pending', 'draft'].includes(String(item.status || item.approval_status || '').toLowerCase()))
    .filter((item) => `${item.title || item.position || item.role || ''} ${item.company_name || item.company || item.organization || ''}`.toLowerCase().includes(searchTerm))
    .sort((a, b) => (internshipPublished(b)?.getTime() || 0) - (internshipPublished(a)?.getTime() || 0))
    .slice(0, 3)
  const isToday = selectedDate.toDateString() === new Date().toDateString()

  return (
    <div className="min-h-screen bg-[#f3f6fc] text-slate-800 transition-colors duration-300 dark:bg-[#0b1425] dark:text-slate-100">
        <header className="sticky top-0 z-30 flex min-h-[78px] items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-4 shadow-sm backdrop-blur-md sm:px-7 lg:pl-[104px] lg:pr-7 xl:pr-9 dark:border-slate-800 dark:bg-[#111d30]/95">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden sm:block"><p className="text-xs font-medium text-slate-400">Student Workspace</p><h1 className="text-lg font-extrabold tracking-tight">Dashboard</h1></div>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <label className="relative hidden lg:block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><UiIcon name="search" size={16} /></span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events or internships..." className="w-56 rounded-xl border border-slate-200 bg-[#f6f8fc] py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 xl:w-64 dark:border-slate-700 dark:bg-slate-800 dark:focus:ring-blue-500/20" /></label>
            <ThemeToggle />
            <Link to="/profile" aria-label="Edit profile" className="-mr-1 flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-blue-100 text-sm font-extrabold text-blue-700 shadow-sm ring-1 ring-blue-100 dark:border-slate-700 dark:bg-blue-900 dark:text-blue-100 dark:ring-slate-700">
              {student?.profile_image ? <img src={student.profile_image} alt="My profile" className="h-full w-full object-cover" /> : (student?.first_name?.charAt(0) || 'S').toUpperCase()}
            </Link>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-6 px-4 py-6 sm:px-7 xl:grid-cols-[minmax(0,1fr)_290px] xl:gap-7 xl:px-9 xl:py-8">
          <main className="min-w-0 space-y-7">
            <section className="cw-dashboard-hero relative min-h-[350px] overflow-hidden rounded-[28px] bg-gradient-to-r from-[#dfeeff] via-[#ebf4ff] to-[#f1eaff] p-6 shadow-sm sm:min-h-[360px] sm:p-8 lg:p-10 dark:from-[#19365c] dark:via-[#1a2e51] dark:to-[#31264e]">
              <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/30 dark:bg-blue-300/5" />
              <div className="pointer-events-none absolute bottom-[-105px] right-24 h-60 w-60 rounded-full border-[38px] border-white/30 dark:border-white/5" />
              <div className="relative z-10 max-w-xl lg:max-w-none lg:pr-[340px]">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700 sm:text-sm dark:text-blue-200">✦ Welcome to CampusWise</p>
                <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight text-[#173257] sm:text-5xl dark:text-white">{loading ? 'Loading your dashboard...' : `Hello, ${fullName}!`}</h2>
                <p className="mt-3 max-w-md text-base leading-7 text-[#527092] sm:text-lg dark:text-blue-100">Your classes, campus events, career opportunities and AI assistant — all in one smart space.</p>
                {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-300">{error}</p>}
                <div className="mt-5 flex flex-wrap gap-2">
                  {student?.student_id && <span className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#355a84] dark:bg-white/10 dark:text-blue-100">ID: {student.student_id}</span>}
                  {student?.batch && <span className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#355a84] dark:bg-white/10 dark:text-blue-100">Batch {student.batch}</span>}
                  {student?.section && <span className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#355a84] dark:bg-white/10 dark:text-blue-100">Section {student.section}</span>}
                  {student?.lab_section && <span className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#355a84] dark:bg-white/10 dark:text-blue-100">Lab {student.lab_section}</span>}
                </div>
              </div>
              {student?.profile_image && (
                <Link to="/profile" aria-label={`View profile for ${fullName}`} className="relative z-10 mt-7 block h-24 w-24 overflow-hidden rounded-full border-4 border-white/80 shadow-md ring-4 ring-blue-200/50 sm:h-32 sm:w-32 lg:absolute lg:right-10 lg:top-1/2 lg:mt-0 lg:h-40 lg:w-40 lg:-translate-y-1/2 dark:border-slate-700 dark:ring-blue-400/20">
                  <img src={student.profile_image} alt="" className="h-full w-full object-cover" />
                </Link>
              )}
            </section>

            <section aria-label="Campus updates">
              <div className="mb-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-blue-600 dark:text-blue-300">Campus updates</p>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-800 dark:text-white sm:text-2xl">What’s happening around you</h2>
              </div>
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                <section className="min-w-0 rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-orange-100 dark:bg-[#17243a] dark:ring-slate-700/70">
                  <div className="flex items-center justify-between gap-3 border-b border-orange-100 pb-4 dark:border-slate-700">
                    <div className="flex min-w-0 items-center gap-2"><span className="rounded-xl bg-orange-100 p-2 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"><UiIcon name="events" size={21} /></span><h3 className="text-base font-extrabold">Upcoming Events</h3></div>
                    <Link to="/events" className="shrink-0 text-xs font-bold text-orange-700 hover:underline dark:text-orange-300">View all →</Link>
                  </div>
                  <div className="mt-4 space-y-3">
                    {updatesLoading ? <p className="py-5 text-sm text-slate-500">Loading upcoming events...</p>
                      : updatesErrors.events ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-200">{updatesErrors.events}</p>
                      : upcomingEvents.length === 0 ? <p className="rounded-xl bg-orange-50/60 p-4 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">{searchTerm ? 'No upcoming events match your search.' : 'No upcoming events with confirmed dates available.'}</p>
                      : upcomingEvents.map((event, index) => {
                        const start = eventStart(event)
                        return <div key={event.id || event.slug || `event-${index}`} className="rounded-2xl bg-[#fff8f0] p-4 dark:bg-slate-800/80">
                          <p className="text-xs font-bold text-orange-700 dark:text-orange-300">{readableDate(start)}</p>
                          <h4 className="mt-1 line-clamp-2 text-sm font-extrabold text-slate-800 dark:text-white">{event.title || event.name || 'Campus event'}</h4>
                          {(event.location || event.venue || event.organizer) && <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-300">{event.location || event.venue || event.organizer}</p>}
                        </div>
                      })}
                  </div>
                </section>
                <section className="min-w-0 rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-emerald-100 dark:bg-[#17243a] dark:ring-slate-700/70">
                  <div className="flex items-center justify-between gap-3 border-b border-emerald-100 pb-4 dark:border-slate-700">
                    <div className="flex min-w-0 items-center gap-2"><span className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><UiIcon name="internship" size={21} /></span><h3 className="text-base font-extrabold">Recent Internships</h3></div>
                    <Link to="/internships" className="shrink-0 text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-300">View all →</Link>
                  </div>
                  <div className="mt-4 space-y-3">
                    {updatesLoading ? <p className="py-5 text-sm text-slate-500">Loading recent internships...</p>
                      : updatesErrors.internships ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-200">{updatesErrors.internships}</p>
                      : recentInternships.length === 0 ? <p className="rounded-xl bg-emerald-50/60 p-4 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">{searchTerm ? 'No internships match your search.' : 'No recent internships are available.'}</p>
                      : recentInternships.map((item, index) => <Link key={item.id || item.slug || `internship-${index}`} to={item.id ? `/internships/${item.id}` : '/internships'} className="block rounded-2xl bg-[#f0fbf6] p-4 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 dark:bg-slate-800/80 dark:hover:bg-slate-700">
                        <h4 className="line-clamp-2 text-sm font-extrabold text-slate-800 dark:text-white">{item.title || item.position || item.role || 'Internship opportunity'}</h4>
                        <p className="mt-1 line-clamp-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{item.company_name || (typeof item.company === 'object' ? item.company?.name : item.company) || item.organization || 'Company not specified'}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-300">
                          {internshipPublished(item) && <span>Posted {readableDate(internshipPublished(item))}</span>}
                          {(item.deadline || item.application_deadline) && <span>· Deadline {readableDate(item.deadline || item.application_deadline)}</span>}
                        </div>
                      </Link>)}
                  </div>
                </section>
              </div>
            </section>

            <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 sm:p-6 dark:bg-[#17243a] dark:ring-slate-700/70">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-300">Academic overview</p><h2 className="mt-1 text-lg font-extrabold">{isToday ? "Today's classes" : `Classes on ${selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}</h2></div><Link to="/routine" className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-300">Full timetable →</Link></div>
              <div className="mt-5 space-y-3">
                {loading ? <p className="text-sm text-slate-500">Loading your routine...</p> : !studentSection ? <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{profileHasSection ? 'Your saved section does not match the current timetable. Please check your batch and section in your profile.' : 'Add your batch and section in your profile to see personalized classes.'} <Link to="/profile" className="font-bold text-blue-600 hover:underline dark:text-blue-300">Edit profile →</Link></div> : selectedClasses.length === 0 ? <div className="rounded-xl bg-[#f5f8fd] p-5 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">No classes listed for {selectedDay}. {studentLab ? `Section ${studentSection} · Lab ${studentLab}` : `Section ${studentSection}`}</div> : selectedClasses.slice(0, 3).map((course, index) => <div key={course.id || `${course.courseCode}-${course.day}-${course.startTime}-${index}`} className="flex items-center gap-4 rounded-2xl bg-[#f6f9fe] px-4 py-3 dark:bg-slate-800/75"><div className="min-w-[86px] border-r border-slate-200 pr-3 text-xs font-bold leading-5 text-blue-700 dark:border-slate-600 dark:text-blue-300">{niceTime(course.startTime)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-slate-800 dark:text-white">{course.courseCode}{course.courseName ? ` - ${course.courseName}` : ''}</p><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-300">{course.courseCode} · {course.room || 'Room TBA'}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${course.type === 'Lab' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-200' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200'}`}>{course.type || 'Class'}</span></div>)}
                {selectedClasses.length > 3 && <p className="text-center text-xs text-slate-500 dark:text-slate-400">+{selectedClasses.length - 3} more classes · <Link to="/routine" className="font-bold text-blue-600 dark:text-blue-300">View all</Link></p>}
              </div>
            </section>
          </main>

          
<aside
  className="space-y-5 xl:sticky xl:top-[103px] xl:self-start"
  aria-label="Personal overview"
>
  <SmallCalendar
    selected={selectedDate}
    onSelect={setSelectedDate}
  />

  <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 dark:bg-[#17243a] dark:ring-slate-700/70">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-extrabold">
        Your day at a glance
      </h3>
      <UiIcon
        name="routine"
        size={20}
        className="text-blue-600 dark:text-blue-300"
      />
    </div>

    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
      {selectedDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })}
    </p>

    <div className="mt-5 flex items-end gap-3">
      <span className="text-4xl font-extrabold text-[#0757ce] dark:text-blue-300">
        {studentSection ? selectedClasses.length : '—'}
      </span>
      <span className="pb-1 text-xs text-slate-500 dark:text-slate-400">
        scheduled classes
      </span>
    </div>

    <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-700">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Your routine
      </p>
      <p className="mt-1 text-sm font-extrabold">
        {studentSection
          ? `Section ${studentSection}${studentLab ? ` · ${studentLab}` : ''}`
          : 'Not configured'}
      </p>
    </div>
  </section>
</aside>
</div>
</div>
)

}
