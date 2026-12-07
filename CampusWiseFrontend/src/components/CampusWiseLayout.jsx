
import { useEffect, useState } from 'react'
import {
  NavLink,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import api from '../services/api'
import CampusWiseLogo from './CampusWiseLogo'
import CampusWiseChatLauncher from './CampusWiseChatLauncher'

function UiIcon({ name, size = 22 }) {
  const paths = {
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    dashboard: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="5" rx="1.5" />
        <rect x="13" y="10" width="8" height="11" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
      </>
    ),
    routine: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18M7 14h4M7 17h7" />
      </>
    ),
    ai: (
      <>
        <rect x="5" y="7" width="14" height="13" rx="3" />
        <path d="M12 3v4M9 3h6M2 12v4M22 12v4" />
        <circle cx="9" cy="13" r="1" />
        <circle cx="15" cy="13" r="1" />
        <path d="M9 17c2 1.5 4 1.5 6 0" />
      </>
    ),
    internship: (
      <>
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13c6 4 12 4 18 0" />
      </>
    ),
    events: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18" />
        <path d="m12 13 1 2 2 .3-1.5 1.5.4 2-1.9-1-1.9 1 .4-2L9 15.3l2-.3z" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.5-7 8-7s8 2.6 8 7" />
      </>
    ),
    admin: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" />
        <path d="M13 8l4 4-4 4M8 12h9" />
      </>
    ),
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.dashboard}
    </svg>
  )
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

  const isDashboard = location.pathname === '/dashboard'
  const isChatbot = location.pathname === '/chatbot'
  const isInternship = location.pathname.startsWith('/internships')
  const isEvents = location.pathname.startsWith('/events')

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    let active = true

    api.get('/auth/me/')
      .then(({ data }) => {
        if (active) {
          setIsAdmin(
            data?.role === 'admin' ||
            data?.is_superuser === true
          )
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  function logout() {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  function toggleSidebar() {
    if (window.innerWidth < 1024) {
      setMobileOpen(value => !value)
    } else {
      setExpanded(value => !value)
    }
  }

  return (
    <div
      className="cw-shell min-h-screen bg-[#f3f6fc] dark:bg-[#0b1425]"
      data-expanded={expanded}
    >
      <style>{`
        .cw-shell {
          --cw-sidebar-width: 310px;
          --cw-history-width: 300px;
          display: flex;
          width: 100%;
          min-width: 0;
        }

        .cw-shell[data-expanded="false"] {
          --cw-sidebar-width: 78px;
        }

        /* MAIN SIDEBAR */

        .cw-app-sidebar {
          position: sticky;
          top: 0;
          width: var(--cw-sidebar-width);
          min-width: var(--cw-sidebar-width);
          height: 100vh;
          flex-shrink: 0;
          transition:
            width 400ms ease,
            min-width 400ms ease;
        }

        .cw-app-brand {
          overflow: hidden;
          max-height: 180px;
          opacity: 1;
          transition:
            max-height 350ms ease,
            opacity 200ms ease;
        }

        .cw-app-logo-mark {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-width: 0;
        }

        .cw-app-logo-mark > * {
          max-width: 100%;
          min-width: 0;
        }

        .cw-app-logo-mark img,
        .cw-app-logo-mark svg {
          max-width: 100%;
          height: auto;
        }

        .cw-app-caption {
          overflow: hidden;
          max-height: 30px;
          opacity: 1;
        }

        .cw-app-label {
          overflow: hidden;
          white-space: nowrap;
          opacity: 1;
          max-width: 195px;
          transition:
            max-width 350ms ease,
            opacity 200ms ease;
        }

        .cw-app-nav-link {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-width: 0;
          height: 48px;
          padding: 0 12px;
          border-radius: 12px;
        }

        /* COLLAPSED SIDEBAR */

        .cw-shell[data-expanded="false"] .cw-app-label {
          max-width: 0;
          opacity: 0;
        }

        .cw-shell[data-expanded="false"] .cw-app-brand,
        .cw-shell[data-expanded="false"] .cw-app-caption {
          max-height: 0;
          opacity: 0;
          margin: 0;
          pointer-events: none;
        }

        .cw-shell[data-expanded="false"] .cw-app-sidebar {
          padding-left: 12px;
          padding-right: 12px;
        }

        .cw-shell[data-expanded="false"] .cw-app-nav-link {
          justify-content: center;
          padding-left: 0;
          padding-right: 0;
        }

        /* PAGE CONTENT */

        .cw-app-content {
          position: relative;
          isolation: isolate;
          flex: 1 1 0%;
          width: 0;
          min-width: 0;
          max-width: 100%;
        }

        .cw-page-outlet {
          position: relative;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          padding-top: 0 !important;
        }

        .cw-page-outlet > * {
          min-width: 0;
          max-width: 100%;
        }

        /*
         * SINGLE SIDEBAR BUTTON
         * Its position is unchanged.
         */

        .cw-layout-toggle {
          position: absolute;
          top: 17px;
          left: 18px;
          z-index: 45;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          border: 1px solid #dbe4f0;
          border-radius: 12px;
          background: white;
          color: #0757ce;
          box-shadow: 0 3px 12px rgba(0,0,0,.07);
          cursor: pointer;
          transition:
            background 200ms ease,
            transform 200ms ease;
        }

        .cw-layout-toggle:hover {
          background: #eff6ff;
          transform: scale(1.04);
        }

        .dark .cw-layout-toggle {
          background: #172742;
          color: white;
          border-color: #475569;
        }

        /*
         * EXISTING PAGE HEADERS
         *
         * Reserve the left side for the button.
         */

        .cw-page-outlet > div > header {
          min-height: 78px;
          padding-left: 82px !important;
          box-sizing: border-box;
        }

        /*
         * INTERNSHIPS + EVENTS FIX
         *
         * Their white header may use <nav>,
         * not <header>.
         *
         * Move only the header contents to the right.
         * Keep the hamburger in its original position.
         */

        .cw-internship-page > div > nav:first-of-type,
        .cw-events-page > div > nav:first-of-type,
        .cw-internship-page > div > header:first-of-type,
        .cw-events-page > div > header:first-of-type {
          padding-left: 104px !important;
          box-sizing: border-box;
        }

        /* Also support a directly rendered page navbar */

        .cw-internship-page > nav:first-child,
        .cw-events-page > nav:first-child,
        .cw-internship-page > header:first-child,
        .cw-events-page > header:first-child {
          padding-left: 104px !important;
          box-sizing: border-box;
        }

        /*
         * Prevent the left logo group from shrinking
         * into the hamburger's reserved space.
         */

        .cw-internship-page nav > div:first-child,
        .cw-events-page nav > div:first-child {
          min-width: 0;
          margin-left: 0;
        }

        /* DASHBOARD LEGACY SIDEBAR */

        .cw-dashboard-page > div > aside.fixed {
          display: none !important;
        }

        .cw-dashboard-page > div >
        button[aria-label="Close navigation"] {
          display: none !important;
        }

        .cw-dashboard-page > div >
        div[class*="lg:ml-"] {
          margin-left: 0 !important;
        }

        .cw-dashboard-page
        button[aria-label="Open navigation menu"],
        .cw-dashboard-page
        button[title="Open navigation"] {
          display: none !important;
        }

        /* HIDE OLD DUPLICATE NAV BUTTONS */

        .cw-page-outlet
        button[aria-label="Open navigation menu"],
        .cw-page-outlet
        button[title="Open navigation"] {
          display: none !important;
        }

        /* CAMPUS AI CHAT HISTORY */

        @media (min-width: 1024px) {
          .cw-chatbot-page >
          div >
          [class~="fixed"][class~="inset-0"][class~="z-30"] {
            position: absolute;
            inset: 0 auto 0 0;
            width: var(--cw-history-width);
            height: 100%;
            z-index: 20;
          }

          .cw-chatbot-page >
          div >
          [class~="fixed"][class~="inset-0"][class~="z-30"]
          > button:first-child {
            display: none;
          }

          .cw-chatbot-page >
          div >
          [class~="fixed"][class~="inset-0"][class~="z-30"]
          > aside {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            height: 100%;
            box-shadow: none;
          }

          .cw-chatbot-page >
          div:has(
            > [class~="fixed"][class~="inset-0"][class~="z-30"]
          ) > header,
          .cw-chatbot-page >
          div:has(
            > [class~="fixed"][class~="inset-0"][class~="z-30"]
          ) > main {
            margin-left: var(--cw-history-width);
            width: calc(100% - var(--cw-history-width));
          }

          .cw-chatbot-page > div > header {
            min-width: 0;
            gap: 12px;
            flex-wrap: wrap;
          }

          .cw-chatbot-page > div > header > div:last-child {
            flex-wrap: wrap;
            justify-content: flex-end;
          }
        }

        @media (min-width: 1024px) and (max-width: 1279px) {
          .cw-shell {
            --cw-history-width: 260px;
          }
        }

        /* MOBILE RESPONSIVE */

        @media (max-width: 1023px) {
          .cw-shell {
            display: block;
          }

          .cw-app-sidebar {
            position: fixed;
            top: 0;
            bottom: 0;
            left: 0;
            width: min(310px, 86vw);
            min-width: 0;
            height: 100vh;
            z-index: 60;
          }

          .cw-app-content {
            display: block;
            width: 100%;
            min-height: 100vh;
          }

          .cw-layout-toggle {
            top: 12px;
            left: 12px;
          }

          .cw-page-outlet > div > header {
            min-height: 68px;
            padding-left: 72px !important;
          }

          .cw-internship-page > div > nav:first-of-type,
          .cw-events-page > div > nav:first-of-type,
          .cw-internship-page > div > header:first-of-type,
          .cw-events-page > div > header:first-of-type,
          .cw-internship-page > nav:first-child,
          .cw-events-page > nav:first-child,
          .cw-internship-page > header:first-child,
          .cw-events-page > header:first-child {
            padding-left: 76px !important;
          }

          .cw-shell[data-expanded="false"] .cw-app-sidebar {
            width: min(310px, 86vw);
            padding-left: 20px;
            padding-right: 20px;
          }

          .cw-shell[data-expanded="false"] .cw-app-brand {
            max-height: 180px;
            opacity: 1;
          }

          .cw-shell[data-expanded="false"] .cw-app-caption {
            max-height: 30px;
            opacity: 1;
          }

          .cw-shell[data-expanded="false"] .cw-app-label {
            max-width: 195px;
            opacity: 1;
          }

          .cw-shell[data-expanded="false"] .cw-app-nav-link {
            justify-content: flex-start;
            padding-left: 12px;
            padding-right: 12px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cw-app-sidebar,
          .cw-app-brand,
          .cw-app-label,
          .cw-layout-toggle {
            transition: none !important;
          }
        }
      `}</style>

      {/* MOBILE BACKDROP */}
      <button
        type="button"
        aria-label="Close navigation"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={() => setMobileOpen(false)}
        className={`
          fixed inset-0 z-50 bg-slate-950/50
          transition-opacity duration-300 lg:hidden
          ${
            mobileOpen
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }
        `}
      />

      {/* CAMPUSWISE MAIN SIDEBAR */}
      <aside
        className={`
          cw-app-sidebar z-40
          flex flex-col overflow-x-hidden overflow-y-auto
          bg-gradient-to-b
          from-[#0757ce] to-[#0747b1]
          px-5 py-5 text-white shadow-xl
          ${
            mobileOpen
              ? 'translate-x-0'
              : '-translate-x-full lg:translate-x-0'
          }
        `}
      >
        {/* LOGO */}
        <div className="cw-app-brand mt-1 w-full min-w-0">
          <Link
            to="/dashboard"
            aria-label="CampusWise home"
            className="
              flex h-[78px] w-full min-w-0
              items-center justify-center
              overflow-hidden rounded-2xl
              bg-white px-4 shadow-md
            "
          >
            <div className="cw-app-logo-mark">
              <CampusWiseLogo
                size="md"
                showTagline={false}
              />
            </div>
          </Link>

          <p className="mt-3 text-center text-[11px] font-medium leading-relaxed text-blue-100">
            Your university, one step ahead.
          </p>
        </div>

        {/* WORKSPACE */}
        <p className="
          cw-app-caption mb-3 mt-8
          whitespace-nowrap px-3 text-[10px]
          font-bold uppercase tracking-[0.2em]
          text-blue-200
        ">
          Workspace
        </p>

        {/* NAVIGATION */}
        <nav
          aria-label="Main navigation"
          className="min-w-0 space-y-1.5"
        >
          {navigation.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard'}
              title={item.label}
              className={({ isActive }) => `
                cw-app-nav-link group
                text-base font-bold
                transition-colors duration-200
                ${
                  isActive
                    ? 'bg-[#FFD447] text-[#18345C] shadow-md'
                    : 'text-blue-50 hover:bg-[#FFD447]/20 hover:text-white'
                }
              `}
            >
              <span className="flex w-6 shrink-0 items-center justify-center transition-transform group-hover:scale-110">
                <UiIcon name={item.icon} />
              </span>

              <span className="cw-app-label">
                {item.label}
              </span>
            </NavLink>
          ))}

          {/* ADMIN */}
          {isAdmin && (
            <NavLink
              to="/admin"
              title="Admin Panel"
              className={({ isActive }) => `
                cw-app-nav-link group
                text-base font-bold
                transition-colors duration-200
                ${
                  isActive
                    ? 'bg-[#FFD447] text-[#18345C] shadow-md'
                    : 'text-blue-50 hover:bg-[#FFD447]/20'
                }
              `}
            >
              <span className="flex w-6 shrink-0 items-center justify-center">
                <UiIcon name="admin" />
              </span>

              <span className="cw-app-label">
                Admin Panel
              </span>
            </NavLink>
          )}
        </nav>

        {/* LOGOUT */}
        <button
          type="button"
          onClick={logout}
          title="Logout"
          className="
            cw-app-nav-link group mt-auto shrink-0
            text-base font-bold text-blue-50
            transition-colors hover:bg-red-500/30
          "
        >
          <span className="flex w-6 shrink-0 items-center justify-center">
            <UiIcon name="logout" />
          </span>

          <span className="cw-app-label">
            Logout
          </span>
        </button>
      </aside>

      {/* CONTENT COLUMN */}
      <div className="cw-app-content">

        {/* ONLY ONE HAMBURGER - POSITION UNCHANGED */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          aria-expanded={mobileOpen || expanded}
          title="Toggle sidebar"
          className="cw-layout-toggle"
        >
          <UiIcon name="menu" size={23} />
        </button>

        {/* EXISTING PAGE CONTENT */}
        <div
          className={`
            cw-page-outlet
            ${isDashboard ? 'cw-dashboard-page' : ''}
            ${isChatbot ? 'cw-chatbot-page' : ''}
            ${isInternship ? 'cw-internship-page' : ''}
            ${isEvents ? 'cw-events-page' : ''}
          `}
        >
          <Outlet />
        </div>
      </div>

      {/* DASHBOARD CHAT LAUNCHER */}
      {isDashboard && (
        <CampusWiseChatLauncher />
      )}
    </div>
  )
}
