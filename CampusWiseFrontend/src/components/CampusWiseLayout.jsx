import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from './CampusWiseLogo'
import CampusWiseChatLauncher from './CampusWiseChatLauncher'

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


const navigation = [
  { label: 'Dashboard', path: '/dashboard', icon: 'dashboard' },
  { label: 'My Routine', path: '/routine', icon: 'routine' },
  { label: 'Campus AI', path: '/chatbot', icon: 'ai' },
  { label: 'Internships', path: '/internships', icon: 'internship' },
  { label: 'Campus Events', path: '/events', icon: 'events' },
  { label: 'My Profile', path: '/profile', icon: 'profile' },
]

export default function CampusWiseLayout() {
  const [expanded, setExpanded] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  // Keep the layout mounted while nested pages change. Close mobile drawer on navigation.
  useEffect(() => { setMobileOpen(false) }, [location.pathname])

  useEffect(() => {
    let active = true
    api.get('/auth/me/').then(({ data }) => {
      if (active) setIsAdmin(data?.role === 'admin' || data?.is_superuser === true)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  function logout() {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[#f3f6fc] dark:bg-[#0b1425]">
      <style>{`
        :root { --cw-shell-ease: cubic-bezier(.22,1,.36,1); --cw-shell-time: 850ms; }
        .cw-app-external-toggle { left: 340px; transition: left var(--cw-shell-time) var(--cw-shell-ease); }
        .cw-app-sidebar { width: 310px; transition: width var(--cw-shell-time) var(--cw-shell-ease), transform 700ms var(--cw-shell-ease), padding var(--cw-shell-time) var(--cw-shell-ease); }
        .cw-app-label { max-width: 190px; opacity: 1; transform: translateX(0); overflow: hidden; white-space: nowrap; transition: opacity 330ms ease 140ms, max-width 700ms var(--cw-shell-ease), transform 600ms var(--cw-shell-ease); }
        .cw-app-brand { max-height: 150px; opacity: 1; overflow: hidden; transition: max-height 650ms var(--cw-shell-ease), opacity 450ms ease, margin 650ms var(--cw-shell-ease); }
        .cw-app-logo-mark { display: flex; max-width: 100%; min-width: 0; align-items: center; justify-content: center; transform: scale(1); transform-origin: center; }
        .cw-app-logo-mark > * { max-width: 100%; }
        .cw-app-logo-mark img, .cw-app-logo-mark svg { max-width: 100%; height: auto; }
        .cw-app-caption { max-height: 28px; opacity: 1; overflow: hidden; transition: max-height 650ms var(--cw-shell-ease), opacity 350ms ease; }
        @media (min-width: 1024px) {
          .cw-app-content { margin-left: 310px; transition: margin-left var(--cw-shell-time) var(--cw-shell-ease); }
          .cw-app-external-toggle[data-expanded="false"] { left: 108px; }
          .cw-app-sidebar[data-expanded="false"] { width: 78px; padding-left: 12px; padding-right: 12px; }
          .cw-app-content[data-expanded="false"] { margin-left: 78px; }
          .cw-app-sidebar[data-expanded="false"] .cw-app-label { max-width: 0; opacity: 0; transform: translateX(-12px); transition-delay: 0ms; }
          .cw-app-sidebar[data-expanded="false"] .cw-app-brand { max-height: 0; margin: 0; opacity: 0; pointer-events: none; }
          .cw-app-sidebar[data-expanded="false"] .cw-app-caption { max-height: 0; opacity: 0; }
        }
        @media (max-width: 1023px) { .cw-app-external-toggle { display: none; } .cw-app-sidebar { width: 300px; } .cw-app-content { margin-left: 0; } }
        @media (prefers-reduced-motion: reduce) { .cw-app-sidebar, .cw-app-content, .cw-app-label, .cw-app-brand, .cw-app-caption, .cw-app-external-toggle { transition-duration: 0.01ms !important; transition-delay: 0ms !important; } }
      `}</style>

      <button type="button" aria-label="Close navigation" tabIndex={mobileOpen ? 0 : -1} aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/50 transition-opacity duration-500 lg:hidden ${mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />

      <aside data-expanded={expanded}
        className={`cw-app-sidebar fixed inset-y-0 left-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto bg-gradient-to-b from-[#0757ce] to-[#0747b1] px-5 py-5 text-white shadow-xl lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="cw-app-brand mt-1 w-full min-w-0">
          <Link
            to="/dashboard"
            aria-label="CampusWise home"
            className="flex h-[78px] w-full min-w-0 items-center justify-center overflow-hidden rounded-2xl bg-white px-4 shadow-md"
          >
            <div className="cw-app-logo-mark w-full [&_img]:max-h-[62px] [&_svg]:max-h-[62px]">
              <CampusWiseLogo size="md" showTagline={false} />
            </div>
          </Link>
          <p className="mt-3 text-center text-[11px] font-medium leading-relaxed text-blue-100">Your university, one step ahead.</p>
        </div>

        <p className="cw-app-caption mb-3 mt-8 whitespace-nowrap px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-200">Workspace</p>
        <nav aria-label="Main navigation" className="space-y-1.5">
          {navigation.map(item => <NavLink key={item.path} to={item.path} title={item.label} end={item.path === '/dashboard'}
            className={({ isActive }) => `group flex h-12 items-center gap-3 rounded-xl px-3 text-base font-bold transition-colors duration-200 ${isActive ? 'bg-[#FFD447] text-[#18345C] shadow-md' : 'text-blue-50 hover:bg-[#FFD447]/20 hover:text-white'}`}>
            <span className="flex w-6 shrink-0 items-center justify-center transition-transform group-hover:scale-110"><UiIcon name={item.icon} size={22} /></span>
            <span className="cw-app-label">{item.label}</span>
          </NavLink>)}
          {isAdmin && <NavLink to="/admin" title="Admin Panel"
            className={({ isActive }) => `group flex h-12 items-center gap-3 rounded-xl px-3 text-base font-bold transition-colors duration-200 ${isActive ? 'bg-[#FFD447] text-[#18345C] shadow-md' : 'text-blue-50 hover:bg-[#FFD447]/20 hover:text-white'}`}>
            <span className="flex w-6 shrink-0 items-center justify-center"><UiIcon name="admin" size={22} /></span><span className="cw-app-label">Admin Panel</span>
          </NavLink>}
        </nav>

        <button type="button" onClick={logout} title="Logout"
          className="group mt-auto flex h-12 items-center gap-3 rounded-xl px-3 text-base font-bold text-blue-50 transition-colors hover:bg-red-500/30">
          <span className="flex w-6 shrink-0 items-center justify-center"><UiIcon name="logout" size={22} /></span><span className="cw-app-label">Logout</span>
        </button>
      </aside>

      {/* Desktop toggle floats just OUTSIDE the sidebar edge (like the example). */}
      <button type="button"
        data-expanded={expanded}
        aria-label={expanded ? 'Minimize sidebar' : 'Expand sidebar'}
        aria-expanded={expanded}
        title={expanded ? 'Minimize sidebar' : 'Expand sidebar'}
        onClick={() => setExpanded(value => !value)}
        className="cw-app-external-toggle fixed top-6 z-[60] hidden h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0757ce] shadow-lg transition-colors hover:bg-[#fff4cc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 lg:flex dark:border-slate-700 dark:bg-[#172742] dark:text-white">
        <UiIcon name="menu" size={24} />
      </button>

      <div data-expanded={expanded} className="cw-app-content min-h-screen min-w-0">
        <div className="sticky top-0 z-30 flex h-12 items-center border-b border-slate-200 bg-white/95 px-4 lg:hidden dark:border-slate-700 dark:bg-[#111d30]/95">
          <button type="button" aria-label="Open sidebar" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-blue-700 dark:text-blue-200"><UiIcon name="menu" /></button>
          <span className="ml-2 text-sm font-bold text-slate-800 dark:text-white">CampusWise</span>
        </div>
        <Outlet />
      </div>
      {location.pathname === '/dashboard' && <CampusWiseChatLauncher />}
    </div>
  )
}
