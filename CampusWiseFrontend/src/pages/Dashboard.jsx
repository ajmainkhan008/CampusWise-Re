import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'
import { days, sections, labSections, getStudentRoutine } from '../routine/RoutineData'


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

const MODULES = [
  { title: 'My Routine', subtitle: 'Your classes, all in one place', icon: 'routine', path: '/routine', bg: 'bg-[#e3f0ff] dark:bg-blue-500/15', iconBg: 'bg-[#cce3ff] dark:bg-blue-500/20', action: 'text-blue-700 dark:text-blue-300', bar: 'bg-blue-500' },
  { title: 'Campus AI', subtitle: 'Ask questions, find answers', icon: 'ai', path: '/chatbot', bg: 'bg-[#efe9ff] dark:bg-violet-500/15', iconBg: 'bg-[#dfd2ff] dark:bg-violet-500/20', action: 'text-violet-700 dark:text-violet-300', bar: 'bg-violet-500' },
  { title: 'Internships', subtitle: 'Discover career opportunities', icon: 'internship', path: '/internships', bg: 'bg-[#e4f8ef] dark:bg-emerald-500/15', iconBg: 'bg-[#cbefde] dark:bg-emerald-500/20', action: 'text-emerald-700 dark:text-emerald-300', bar: 'bg-emerald-500' },
  { title: 'Campus Events', subtitle: 'Stay connected with campus life', icon: 'events', path: '/events', bg: 'bg-[#fff0df] dark:bg-orange-500/15', iconBg: 'bg-[#ffe0bb] dark:bg-orange-500/20', action: 'text-orange-700 dark:text-orange-300', bar: 'bg-orange-500' },
]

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
  const navigate = useNavigate()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false) // Mobile drawer
  const [sidebarExpanded, setSidebarExpanded] = useState(false) // Desktop: icons-only by default
  const [search, setSearch] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => new Date())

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

  const handleLogout = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  const isAdmin = student?.role === 'admin' || student?.is_superuser === true
  const fullName = `${student?.first_name || ''} ${student?.last_name || ''}`.trim() || student?.student_id || 'Student'
  const studentSection = resolveProfileSection(student)
  const studentLab = resolveProfileLab(student, studentSection)
  const profileHasSection = Boolean(student?.section)

  const routine = useMemo(() => {
    if (!studentSection) return []
    return getStudentRoutine(studentSection, studentLab) || []
  }, [studentSection, studentLab])

  const selectedDay = selectedDate.toLocaleDateString('en-US', { weekday: 'long' })
  const selectedClasses = useMemo(() => routine.filter((item) => item.day === selectedDay).sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)), [routine, selectedDay])
  const moduleResults = MODULES.filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(search.trim().toLowerCase()))
  const isToday = selectedDate.toDateString() === new Date().toDateString()

  const navItems = [
    { label: 'Dashboard', icon: 'dashboard', path: '/dashboard' },
    ...MODULES.map((item) => ({ label: item.title, icon: item.icon, path: item.path })),
    { label: 'My Profile', icon: 'profile', path: '/profile' },
  ]

  return (
    <div className="min-h-screen bg-[#f3f6fc] text-slate-800 transition-colors duration-300 dark:bg-[#0b1425] dark:text-slate-100">
      {/* Keep the overlay mounted so it can fade out instead of disappearing instantly. */}
      <button
        type="button"
        aria-label="Close navigation"
        aria-hidden={!sidebarOpen}
        tabIndex={sidebarOpen ? 0 : -1}
        onClick={() => setSidebarOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/55 transition-opacity duration-[850ms] ease-out lg:hidden ${sidebarOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      {/* Deliberate motion design: one synchronized timeline for rail, content, and labels. */}
      <style>{`
        :root { --cw-sidebar-ease: cubic-bezier(.22, 1, .36, 1); --cw-sidebar-duration: 900ms; }
        @keyframes cw-dashboard-enter {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .cw-dashboard-hero { animation: cw-dashboard-enter 650ms ease-out both; }
        .cw-smooth-sidebar { backface-visibility: hidden; }
        .cw-smooth-sidebar .cw-smooth-label {
          display: inline-block;
          min-width: 0;
          transform-origin: left center;
          transition: opacity 340ms ease, transform 650ms var(--cw-sidebar-ease), max-width 750ms var(--cw-sidebar-ease);
        }
        .cw-smooth-sidebar .cw-smooth-brand {
          transition: max-height 760ms var(--cw-sidebar-ease), opacity 420ms ease,
                      margin 760ms var(--cw-sidebar-ease) !important;
        }
        .cw-smooth-sidebar .cw-smooth-caption,
        .cw-smooth-sidebar .cw-smooth-promo {
          transition: max-height 760ms var(--cw-sidebar-ease), opacity 400ms ease,
                      margin 760ms var(--cw-sidebar-ease), padding 760ms var(--cw-sidebar-ease) !important;
        }
        @media (min-width: 1024px) {
          .cw-smooth-sidebar {
            width: 78px;
            padding-left: 12px;
            padding-right: 12px;
            transition: width var(--cw-sidebar-duration) var(--cw-sidebar-ease),
                        padding var(--cw-sidebar-duration) var(--cw-sidebar-ease) !important;
          }
          .cw-smooth-sidebar[data-expanded="true"] {
            width: 310px;
            padding-left: 20px;
            padding-right: 20px;
          }
          .cw-smooth-main {
            margin-left: 78px;
            transition: margin-left var(--cw-sidebar-duration) var(--cw-sidebar-ease) !important;
          }
          .cw-smooth-main[data-expanded="true"] { margin-left: 310px; }
          .cw-smooth-sidebar .cw-smooth-label { max-width: 0; opacity: 0; transform: translateX(-14px); }
          .cw-smooth-sidebar[data-expanded="true"] .cw-smooth-label {
            max-width: 170px; opacity: 1; transform: translateX(0);
            transition-delay: 190ms, 160ms, 0ms;
          }
          .cw-smooth-sidebar[data-expanded="false"] .cw-smooth-label {
            transition-delay: 0ms, 0ms, 130ms;
          }
          .cw-smooth-sidebar .cw-nav-link:nth-child(2) .cw-smooth-label { transition-delay: 230ms, 200ms, 0ms; }
          .cw-smooth-sidebar .cw-nav-link:nth-child(3) .cw-smooth-label { transition-delay: 260ms, 230ms, 0ms; }
          .cw-smooth-sidebar .cw-nav-link:nth-child(4) .cw-smooth-label { transition-delay: 290ms, 260ms, 0ms; }
          .cw-smooth-sidebar .cw-nav-link:nth-child(5) .cw-smooth-label { transition-delay: 320ms, 290ms, 0ms; }
          .cw-smooth-sidebar[data-expanded="false"] .cw-nav-link .cw-smooth-label { transition-delay: 0ms, 0ms, 130ms; }
        }
        @media (max-width: 1023px) {
          .cw-smooth-sidebar { transition: transform 820ms var(--cw-sidebar-ease) !important; }
          .cw-smooth-sidebar .cw-smooth-label { max-width: 190px; opacity: 1; transform: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cw-smooth-sidebar, .cw-smooth-main,
          .cw-smooth-sidebar .cw-smooth-label,
          .cw-smooth-sidebar .cw-smooth-brand,
          .cw-smooth-sidebar .cw-smooth-caption,
          .cw-smooth-sidebar .cw-smooth-promo { transition-duration: 0.01ms !important; transition-delay: 0ms !important; }
          .cw-dashboard-hero { animation: none !important; }
        }
      `}</style>

      <aside data-expanded={sidebarExpanded} className={`cw-smooth-sidebar fixed inset-y-0 left-0 z-50 flex w-[300px] flex-col overflow-x-hidden bg-gradient-to-b from-[#0757ce] to-[#0747b1] text-white shadow-xl transition-[width,transform,padding] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] lg:translate-x-0  px-5 py-6 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Navigation toggle is always the first control inside the blue sidebar. */}
        <div className="flex h-[52px] shrink-0 items-center justify-start">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth >= 1024) {
                setSidebarExpanded((expanded) => !expanded)
              } else {
                setSidebarOpen(false)
              }
            }}
            aria-label={sidebarExpanded ? 'Collapse sidebar' : 'Toggle sidebar'}
            aria-expanded={sidebarExpanded}
            title={sidebarExpanded ? 'Collapse menu' : 'Expand menu'}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white transition-all duration-200 hover:scale-105 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <UiIcon name="menu" size={24} className={`transition-transform duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] ${sidebarExpanded ? 'lg:rotate-180' : 'lg:rotate-0'}`} />
          </button>
        </div>

        {/* Full-width brand row prevents the logo from overflowing the sidebar. */}
        <div className={`cw-smooth-brand w-full min-w-0 overflow-hidden transition-[max-height,opacity,margin] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] lg:will-change-[max-height,opacity] ${sidebarExpanded ? 'lg:mt-4 lg:max-h-[180px] lg:opacity-100' : 'lg:mt-0 lg:max-h-0 lg:opacity-0 lg:pointer-events-none'} mt-4`}>
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            aria-label="CampusWise Dashboard"
            className="flex w-full min-w-0 items-center justify-center overflow-hidden rounded-2xl bg-white px-3 py-3 shadow-md"
          >
            <div className="flex min-w-0 max-w-full items-center justify-center">
              <CampusWiseLogo size="sm" showTagline={false} />
            </div>
          </Link>
          <p className="mt-3 text-center text-xs font-medium leading-5 text-blue-100/90">
            Your university, one step ahead.
          </p>
        </div>

        <p className={`cw-smooth-caption overflow-hidden whitespace-nowrap px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-200 transition-[max-height,opacity,margin] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] ${sidebarExpanded ? 'lg:mb-3 lg:mt-8 lg:max-h-8 lg:opacity-100' : 'lg:mb-0 lg:mt-2 lg:max-h-0 lg:opacity-0'} mb-3 mt-8`}>
          Workspace
        </p>
        <nav className="space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link key={item.path} to={item.path} title={item.label} aria-label={item.label} onClick={() => setSidebarOpen(false)} className={`cw-nav-link group flex h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all duration-200 hover:translate-x-0.5 lg:justify-start ${item.path === '/dashboard' ? 'bg-white text-[#0757ce] shadow-lg' : 'text-blue-50 hover:bg-white/15 hover:text-white'}`}>
              <span className="flex w-6 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-110"><UiIcon name={item.icon} size={22} /></span>
              <span className={`cw-smooth-label block overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] `}>{item.label}</span>
            </Link>
          ))}
          {isAdmin && <Link to="/admin" title="Admin Panel" aria-label="Admin Panel" onClick={() => setSidebarOpen(false)} className={`group flex h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-blue-50 transition-all hover:bg-white/15 lg:justify-start`}><span className="flex w-6 shrink-0 justify-center group-hover:scale-110"><UiIcon name="admin" size={22} /></span><span className={`cw-smooth-label block overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] `}>Admin Panel</span></Link>}
        </nav>
        <div className={`cw-smooth-promo mt-auto overflow-hidden rounded-2xl border border-white/20 bg-white/10 transition-[max-height,opacity,padding,border-width] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] ${sidebarExpanded ? 'lg:max-h-44 lg:p-4 lg:opacity-100' : 'lg:max-h-0 lg:p-0 lg:opacity-0 lg:border-0 lg:pointer-events-none'} p-4`}>
          <p className="text-sm font-bold">Make today count ✨</p>
          <p className="mt-1 text-xs leading-5 text-blue-100">Your next opportunity begins on campus.</p>
          <div className="mt-4 h-1.5 rounded-full bg-white/20"><div className="h-full w-2/3 rounded-full bg-[#ffd448]" /></div>
        </div>
        <button type="button" onClick={handleLogout} title="Logout" aria-label="Logout" className={`group mt-5 flex h-12 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-blue-50 transition hover:bg-red-500/30 lg:justify-start`}><span className="flex w-6 shrink-0 justify-center group-hover:scale-110"><UiIcon name="logout" size={22} /></span><span className={`cw-smooth-label block overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] `}>Logout</span></button>
      </aside>

      <div data-expanded={sidebarExpanded} className={`cw-smooth-main min-h-screen transition-[margin-left] duration-[900ms] ease-[cubic-bezier(0.22,0.82,0.18,1)] `}>
        <header className="sticky top-0 z-30 flex min-h-[78px] items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-4 shadow-sm backdrop-blur-md sm:px-7 xl:px-9 dark:border-slate-800 dark:bg-[#111d30]/95">
          <div className="flex min-w-0 items-center gap-3">
            {/* Only mobile needs a topbar toggle because its sidebar is fully off-screen. */}
            <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation menu" aria-expanded={sidebarOpen} title="Open navigation" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><UiIcon name="menu" size={22} /></button>
            <div className="hidden sm:block"><p className="text-xs font-medium text-slate-400">Student Workspace</p><h1 className="text-lg font-extrabold tracking-tight">Dashboard</h1></div>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <label className="relative hidden lg:block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><UiIcon name="search" size={16} /></span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a CampusWise module..." className="w-56 rounded-xl border border-slate-200 bg-[#f6f8fc] py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 xl:w-64 dark:border-slate-700 dark:bg-slate-800 dark:focus:ring-blue-500/20" /></label>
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
                <Link to="/routine" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#ffc928] px-5 py-3 text-sm font-extrabold text-[#173257] shadow-lg shadow-yellow-400/20 transition hover:-translate-y-0.5 hover:bg-[#ffda56]">View My Routine <span aria-hidden="true">→</span></Link>
              </div>
              {student?.profile_image && (
                <Link to="/profile" aria-label={`View profile for ${fullName}`} className="relative z-10 mt-7 block h-24 w-24 overflow-hidden rounded-full border-4 border-white/80 shadow-md ring-4 ring-blue-200/50 sm:h-32 sm:w-32 lg:absolute lg:right-10 lg:top-1/2 lg:mt-0 lg:h-40 lg:w-40 lg:-translate-y-1/2 dark:border-slate-700 dark:ring-blue-400/20">
                  <img src={student.profile_image} alt="" className="h-full w-full object-cover" />
                </Link>
              )}
            </section>

            <section>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-[11px] font-bold uppercase tracking-[0.17em] text-blue-600 dark:text-blue-300">Explore your campus</p><h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-800 dark:text-white sm:text-2xl">Everything in one place</h2></div>
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-300">4 CampusWise modules</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {moduleResults.map((item) => <Link key={item.path} to={item.path} className={`group relative flex min-h-[183px] flex-col overflow-hidden rounded-[24px] p-5 shadow-sm ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-blue-500 ${item.bg}`}>
                  <div className={`absolute left-0 top-0 h-1 w-0 transition-all duration-300 group-hover:w-full ${item.bar}`} />
                  <div className="flex items-start justify-between"><span className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${item.iconBg}`}><UiIcon name={item.icon} size={29} /></span><span className={`text-xl font-bold transition-transform group-hover:translate-x-1 ${item.action}`}>↗</span></div>
                  <h3 className="mt-5 text-lg font-extrabold text-slate-800 dark:text-white">{item.title}</h3><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{item.subtitle}</p><span className={`mt-4 text-xs font-bold ${item.action}`}>Open module →</span>
                </Link>)}
                {moduleResults.length === 0 && <p className="col-span-full rounded-2xl bg-white p-6 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">No modules match your search.</p>}
              </div>
            </section>

            <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 sm:p-6 dark:bg-[#17243a] dark:ring-slate-700/70">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-300">Academic overview</p><h2 className="mt-1 text-lg font-extrabold">{isToday ? "Today's classes" : `Classes on ${selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}</h2></div><Link to="/routine" className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-300">Full timetable →</Link></div>
              <div className="mt-5 space-y-3">
                {loading ? <p className="text-sm text-slate-500">Loading your routine...</p> : !studentSection ? <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{profileHasSection ? 'Your saved section does not match the current timetable. Please check your batch and section in your profile.' : 'Add your batch and section in your profile to see personalized classes.'} <Link to="/profile" className="font-bold text-blue-600 hover:underline dark:text-blue-300">Edit profile →</Link></div> : selectedClasses.length === 0 ? <div className="rounded-xl bg-[#f5f8fd] p-5 text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-300">No classes listed for {selectedDay}. {studentLab ? `Section ${studentSection} · Lab ${studentLab}` : `Section ${studentSection}`}</div> : selectedClasses.slice(0, 3).map((course, index) => <div key={course.id || `${course.courseCode}-${course.day}-${course.startTime}-${index}`} className="flex items-center gap-4 rounded-2xl bg-[#f6f9fe] px-4 py-3 dark:bg-slate-800/75"><div className="min-w-[86px] border-r border-slate-200 pr-3 text-xs font-bold leading-5 text-blue-700 dark:border-slate-600 dark:text-blue-300">{niceTime(course.startTime)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-slate-800 dark:text-white">{course.courseName || course.courseCode}</p><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-300">{course.courseCode} · {course.room || 'Room TBA'}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${course.type === 'Lab' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-200' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200'}`}>{course.type || 'Class'}</span></div>)}
                {selectedClasses.length > 3 && <p className="text-center text-xs text-slate-500 dark:text-slate-400">+{selectedClasses.length - 3} more classes · <Link to="/routine" className="font-bold text-blue-600 dark:text-blue-300">View all</Link></p>}
              </div>
            </section>
          </main>

          <aside className="space-y-5 xl:sticky xl:top-[103px] xl:self-start" aria-label="Personal overview">
            <SmallCalendar selected={selectedDate} onSelect={setSelectedDate} />
            <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 dark:bg-[#17243a] dark:ring-slate-700/70"><div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">Your day at a glance</h3><UiIcon name="routine" size={20} className="text-blue-600 dark:text-blue-300" /></div><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p><div className="mt-5 flex items-end gap-3"><span className="text-4xl font-extrabold text-[#0757ce] dark:text-blue-300">{studentSection ? selectedClasses.length : '—'}</span><span className="pb-1 text-xs text-slate-500 dark:text-slate-400">scheduled classes</span></div><div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-700"><p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Your routine</p><p className="mt-1 text-sm font-extrabold">{studentSection ? `Section ${studentSection}${studentLab ? ` · ${studentLab}` : ''}` : 'Not configured'}</p></div></section>
            <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-slate-100 dark:bg-[#17243a] dark:ring-slate-700/70"><h3 className="text-sm font-extrabold">Quick access</h3><div className="mt-4 space-y-2"><Link to="/events" className="flex items-center gap-3 rounded-xl bg-rose-50 px-3 py-3 text-xs font-semibold text-slate-700 transition hover:bg-rose-100 dark:bg-rose-500/10 dark:text-slate-200 dark:hover:bg-rose-500/20"><UiIcon name="events" size={20} className="text-rose-600 dark:text-rose-300" />Browse campus events<span className="ml-auto">→</span></Link><Link to="/internships" className="flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-3 text-xs font-semibold text-slate-700 transition hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-slate-200 dark:hover:bg-emerald-500/20"><UiIcon name="internship" size={20} className="text-emerald-600 dark:text-emerald-300" />Find an internship<span className="ml-auto">→</span></Link><Link to="/chatbot" className="flex items-center gap-3 rounded-xl bg-violet-50 px-3 py-3 text-xs font-semibold text-slate-700 transition hover:bg-violet-100 dark:bg-violet-500/10 dark:text-slate-200 dark:hover:bg-violet-500/20"><UiIcon name="ai" size={20} className="text-violet-600 dark:text-violet-300" />Ask Campus AI<span className="ml-auto">→</span></Link></div></section>
          </aside>
        </div>
      </div>
    </div>
  )
}
