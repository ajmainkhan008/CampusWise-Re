
import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'

function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()

  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const response = await api.get('/auth/me/')
        const user = response.data

        if (user.role !== 'admin' && user.is_superuser !== true) {
          navigate('/dashboard')
          return
        }

        setAdmin(user)
      } catch (error) {
        localStorage.removeItem('access')
        localStorage.removeItem('refresh')
        localStorage.removeItem('student_id')
        navigate('/')
      } finally {
        setLoading(false)
      }
    }

    checkAdmin()
  }, [navigate])

  const logout = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  const sections = [
    {
      label: 'Overview',
      path: '/admin',
      icon: '▦',
      description: 'View important statistics and monitor CampusWise.',
    },
    {
      label: 'Internships',
      path: '/admin/internships',
      icon: '💼',
      description: 'Add, update, publish, and manage internship opportunities.',
    },
    {
      label: 'Events',
      path: '/admin/events',
      icon: '📅',
      description: 'Create and manage university events and announcements.',
    },
    {
      label: 'Class Routine',
      path: '/admin/routine',
      icon: '🗓️',
      description: 'Add and update class schedules for students.',
    },
    {
      label: 'Students',
      path: '/admin/students',
      icon: '🎓',
      description: 'View registered students and manage student accounts.',
    },
    {
      label: 'Chatbot PDFs',
      path: '/admin/documents',
      icon: '📚',
      description: 'Upload university documents for the chatbot knowledge base.',
    },
    {
      label: 'Answer Feedback',
      path: '/admin/feedback',
      icon: '⭐',
      description: 'Review ratings submitted for chatbot answers.',
    },
    {
      label: 'Unanswered Questions',
      path: '/admin/unanswered',
      icon: '❓',
      description: 'Review questions the chatbot could not answer.',
    },
    ...(admin?.is_superuser
      ? [
          {
            label: 'Admin Requests',
            path: '/admin/requests',
            icon: '👤',
            description: 'Review and manage administrator access requests.',
          },
        ]
      : []),
  ]

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-200">
        <div className="flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
          <span className="text-sm font-medium">
            Loading admin panel...
          </span>
        </div>
      </div>
    )
  }

  if (!admin) {
    return null
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">

      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 shadow-sm backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">

        <h1 className="flex items-center gap-3 text-xl font-bold tracking-tight">
          <CampusWiseLogo size="sm" showTagline={false} />
          <span className="text-blue-600 dark:text-cyan-400">Admin</span>
        </h1>

        <div className="flex items-center gap-2 sm:gap-3">

          <span className="hidden text-sm font-medium text-slate-500 dark:text-slate-400 sm:block">
            {admin.first_name || admin.student_id || 'Administrator'}
          </span>

          <ThemeToggle />

          <button
            onClick={() => navigate('/admin')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-blue-50 hover:text-blue-700 active:scale-95 dark:text-slate-300 dark:hover:border dark:hover:border-cyan-500/40 dark:hover:bg-cyan-500/15 dark:hover:text-cyan-300 dark:active:bg-cyan-500/25"
          >
            Back to Dashboard
          </button>

          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-blue-50 hover:text-blue-700 active:scale-95 dark:text-slate-300 dark:hover:border dark:hover:border-cyan-500/40 dark:hover:bg-cyan-500/15 dark:hover:text-cyan-300 dark:active:bg-cyan-500/25"
          >
            Student View
          </button>

          <button
            onClick={logout}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-lg hover:shadow-red-500/20 active:translate-y-0 active:scale-95 dark:hover:bg-red-500 dark:hover:shadow-red-500/30"
          >
            Logout
          </button>

        </div>
      </header>

      <div className="flex flex-1">

        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:block">

          <p className="mb-5 px-3 text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Administration
          </p>

          <nav className="space-y-2">

            {sections.map((section) => {
              const active =
                section.path === '/admin'
                  ? location.pathname === '/admin'
                  : location.pathname.startsWith(section.path)

              return (
                <button
                  key={section.path}
                  onClick={() => navigate(section.path)}
                  className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-200 ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20 dark:border-cyan-500 dark:bg-cyan-600 dark:text-white dark:shadow-cyan-600/20'
                      : 'border-transparent text-slate-600 hover:translate-x-1 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:translate-x-1 dark:hover:border-cyan-500/40 dark:hover:bg-cyan-500/15 dark:hover:text-cyan-300'
                  }`}
                >
                  <span className="text-lg transition-transform duration-200 group-hover:scale-110">
                    {section.icon}
                  </span>

                  {section.label}

                  <span
                    className={`ml-auto transition-transform duration-200 ${
                      active
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:translate-x-1 group-hover:opacity-100'
                    }`}
                  >
                    →
                  </span>
                </button>
              )
            })}

          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-5 md:p-8">
          <Outlet context={{ admin, sections }} />
        </main>

      </div>
    </div>
  )
}

export default AdminLayout
