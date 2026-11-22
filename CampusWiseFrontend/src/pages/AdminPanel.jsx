
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../services/api'

function AdminPanel() {
  const navigate = useNavigate()
  const location = useLocation()

  const [admin, setAdmin] = useState(null)
  const [stats, setStats] = useState(null)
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

        try {
          const statsResponse = await api.get('/internships/admin/stats/')
          setStats(statsResponse.data)
        } catch (error) {
          console.error('Could not load admin statistics:', error)
        }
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
    { label: 'Overview', path: '/admin', icon: '▦' },
    { label: 'Internships', path: '/admin/internships', icon: '💼' },
    { label: 'Events', path: '/admin/events', icon: '📅' },
    { label: 'Class Routine', path: '/admin/routine', icon: '🗓️' },
    { label: 'Chatbot PDFs', path: '/admin/documents', icon: '📚' },
    ...(admin?.is_superuser
      ? [{ label: 'Admin Requests', path: '/admin/requests', icon: '👤' }]
      : []),
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-gray-900">
        Loading admin panel...
      </div>
    )
  }

  const statCards = [
    {
      label: 'Total Internships',
      value: stats?.total_internships ?? 0,
      icon: '💼',
    },
    {
      label: 'Published',
      value: stats?.published_internships ?? 0,
      icon: '✅',
    },
    {
      label: 'Pending Review',
      value: stats?.pending_review ?? 0,
      icon: '⏳',
    },
    {
      label: 'Closed',
      value: stats?.closed_internships ?? 0,
      icon: '📁',
    },
  ]

  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">

      {/* Header */}
      <header className="h-16 border-b border-gray-200 px-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">
          CampusWise <span className="text-blue-600">Admin</span>
        </h1>

        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500 hidden sm:block">
            {admin?.first_name || admin?.student_id || 'Administrator'}
          </span>

          <button
            onClick={() => navigate('/dashboard')}
            className="text-sm text-gray-600 hover:text-blue-600"
          >
            Student View
          </button>

          <button
            onClick={logout}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex flex-1">

        {/* Sidebar */}
        <aside className="w-64 border-r border-gray-200 p-4 hidden md:block">
          <p className="text-xs uppercase text-gray-500 font-semibold mb-4">
            Administration
          </p>

          <nav className="space-y-2">
            {sections.map((section) => {
              const active = location.pathname === section.path

              return (
                <button
                  key={section.path}
                  onClick={() => navigate(section.path)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span>{section.icon}</span>
                  {section.label}
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 md:p-8">

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">
              Dashboard Overview
            </h2>
            <p className="text-gray-500 mt-2">
              Welcome to the CampusWise administration panel.
            </p>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-10">
            {statCards.map((card) => (
              <div
                key={card.label}
                className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
              >
                <div className="flex justify-between items-center mb-4">
                  <p className="text-gray-500 text-sm">{card.label}</p>
                  <span className="text-xl">{card.icon}</span>
                </div>

                <p className="text-3xl font-bold text-gray-900">
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          {/* Management Pages */}
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Management Sections
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {sections
              .filter((section) => section.path !== '/admin')
              .map((section) => (
                <button
                  key={section.path}
                  onClick={() => navigate(section.path)}
                  className="bg-white border border-gray-200 hover:border-blue-500 hover:shadow-md rounded-xl p-6 text-left transition"
                >
                  <span className="text-3xl">{section.icon}</span>

                  <h4 className="font-semibold text-lg mt-4 text-gray-900">
                    {section.label}
                  </h4>

                  <p className="text-gray-500 text-sm mt-2">
                    Open {section.label} management
                  </p>
                </button>
              ))}
          </div>

        </main>
      </div>
    </div>
  )
}

export default AdminPanel
