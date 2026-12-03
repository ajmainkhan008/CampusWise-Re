
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'

function Dashboard() {
  const navigate = useNavigate()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchStudent = async () => {
      try {
        const response = await api.get('/auth/me/')
        setStudent(response.data)
      } catch {
        setError('Could not load student information.')
      } finally {
        setLoading(false)
      }
    }

    fetchStudent()
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  const sections = [
    {
      title: 'Events',
      description: 'Explore university events and activities.',
      icon: '📅',
      path: '/events',
      accent: 'blue',
    },
    {
      title: 'Class Routine',
      description: 'View your weekly class schedule.',
      icon: '📚',
      path: '/routine',
      accent: 'violet',
    },
    {
      title: 'Internship',
      description: 'Explore internship opportunities.',
      icon: '💼',
      path: '/internships',
      accent: 'emerald',
    },
    {
      title: 'Chatbot',
      description: 'Get help with your university questions.',
      icon: '💬',
      path: '/chatbot',
      accent: 'cyan',
    },
  ]

  const accentStyles = {
    blue: {
      icon: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
      glow: 'hover:border-blue-300 dark:hover:border-blue-400/60',
      title: 'group-hover:text-blue-700 dark:group-hover:text-blue-300',
      arrow: 'text-blue-600 dark:text-blue-400',
    },
    violet: {
      icon: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
      glow: 'hover:border-violet-300 dark:hover:border-violet-400/60',
      title: 'group-hover:text-violet-700 dark:group-hover:text-violet-300',
      arrow: 'text-violet-600 dark:text-violet-400',
    },
    emerald: {
      icon: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
      glow: 'hover:border-emerald-300 dark:hover:border-emerald-400/60',
      title: 'group-hover:text-emerald-700 dark:group-hover:text-emerald-300',
      arrow: 'text-emerald-600 dark:text-emerald-400',
    },
    cyan: {
      icon: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
      glow: 'hover:border-cyan-300 dark:hover:border-cyan-400/60',
      title: 'group-hover:text-cyan-700 dark:group-hover:text-cyan-300',
      arrow: 'text-cyan-600 dark:text-cyan-400',
    },
  }

  const isAdmin =
    student?.role === 'admin' || student?.is_superuser === true

  return (
    <div className="min-h-screen bg-slate-100 transition-colors duration-300 dark:bg-[#080f1e]">

      <nav className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 shadow-sm transition-colors md:px-10 dark:border-slate-700/70 dark:bg-[#111c30]">

        <h1 className="shrink-0">
          <CampusWiseLogo size="sm" showTagline={false} />
        </h1>

        <div className="flex flex-wrap items-center gap-3">

          <ThemeToggle />

          {isAdmin && (
            <Link
              to="/admin"
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-800 hover:shadow-lg dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              ⚙️ Admin Panel
            </Link>
          )}

          <Link
            to="/profile"
            className="rounded-lg border border-blue-600 px-4 py-2 font-medium text-blue-600 transition hover:-translate-y-0.5 hover:bg-blue-50 dark:border-cyan-500 dark:text-cyan-400 dark:hover:bg-cyan-400/10"
          >
            Edit Profile
          </Link>

          <button
            onClick={handleLogout}
            className="rounded-lg bg-red-600 px-4 py-2 text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-lg"
          >
            Logout
          </button>

        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-6 py-12">

        <div className="mb-12">

          {loading ? (
            <p className="text-gray-600 dark:text-slate-400">
              Loading student information...
            </p>
          ) : error ? (
            <p className="text-red-600 dark:text-red-400">{error}</p>
          ) : student ? (

            <div className="flex items-center gap-5">

              {student.profile_image ? (
                <img
                  src={student.profile_image}
                  alt="Profile"
                  className="h-20 w-20 rounded-full border-2 border-blue-200 object-cover shadow-md dark:border-cyan-500/50"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-blue-200 bg-blue-100 text-3xl font-bold text-blue-700 shadow-sm dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300">
                  {student.first_name?.charAt(0) ||
                    student.student_id?.charAt(0) ||
                    'S'}
                </div>
              )}

              <div>

                <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
                  Welcome,{' '}
                  {`${student.first_name || ''} ${student.last_name || ''}`.trim() ||
                    student.student_id}
                  !
                </h2>

                <p className="mt-1 text-gray-600 dark:text-slate-300">
                  Student ID: {student.student_id}
                </p>

                <p className="text-gray-500 dark:text-slate-400">
                  {student.department}{' '}
                  {student.batch && `• Batch ${student.batch}`}{' '}
                  {student.section && `• Section ${student.section}`}
                </p>

              </div>
            </div>

          ) : null}

        </div>

        <div className="mb-6">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white">
            Explore CampusWise
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
            Everything you need for your university experience.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">

          {sections.map((section) => {
            const style = accentStyles[section.accent]

            return (
              <Link
                key={section.path}
                to={section.path}
                className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-2 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:border-slate-700 dark:bg-[#17243a] dark:shadow-black/20 dark:hover:bg-[#1c2c45] dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.35)] dark:focus:ring-offset-[#080f1e] ${style.glow}`}
              >

                <div className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-blue-500 to-cyan-400 transition-transform duration-300 group-hover:scale-x-100" />

                <div className="flex items-start justify-between">

                  <div className={`flex h-16 w-16 items-center justify-center rounded-2xl text-3xl shadow-sm transition duration-300 group-hover:scale-110 group-hover:rotate-3 ${style.icon}`}>
                    {section.icon}
                  </div>

                  <span className={`text-2xl transition duration-300 group-hover:translate-x-1 ${style.arrow}`}>
                    →
                  </span>

                </div>

                <h4 className={`mt-7 text-xl font-bold text-slate-800 transition-colors duration-200 dark:text-white ${style.title}`}>
                  {section.title}
                </h4>

                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">
                  {section.description}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-600/70">

                  <span className={`text-sm font-semibold transition-colors ${style.arrow}`}>
                    Open Section
                  </span>

                  <span className="text-xs font-medium text-slate-400 transition-colors group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300">
                    Explore →
                  </span>

                </div>

              </Link>
            )
          })}

        </div>
      </main>
    </div>
  )
}

export default Dashboard
