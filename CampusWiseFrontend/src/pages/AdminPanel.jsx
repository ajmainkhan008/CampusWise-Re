
import { useEffect, useState } from 'react'
import { useOutletContext, useNavigate } from 'react-router-dom'
import api from '../services/api'

function AdminPanel() {
  const { admin, sections } = useOutletContext()
  const navigate = useNavigate()

  const [stats, setStats] = useState(null)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const results = await Promise.allSettled([
          api.get('/internships/admin/stats/'),
          api.get('/chatbot/chat/feedback/'),
api.get('/chatbot/chat/unanswered/'),
        ])

        const internshipStats =
          results[0].status === 'fulfilled'
            ? results[0].value.data
            : {}

        const feedback =
          results[1].status === 'fulfilled'
            ? results[1].value.data
            : []

        const unanswered =
          results[2].status === 'fulfilled'
            ? results[2].value.data
            : []

        setStats({
          ...internshipStats,
          feedback_count: Array.isArray(feedback) ? feedback.length : 0,
          unresolved_questions: Array.isArray(unanswered)
            ? unanswered.filter((question) => !question.is_resolved).length
            : 0,
        })

        results.forEach((result, index) => {
          if (result.status === 'rejected') {
            console.error(`Could not load admin statistics (${index}):`, result.reason)
          }
        })
      } catch (error) {
        console.error('Could not load admin statistics:', error)
      }
    }

    fetchStats()
  }, [])

  const statCards = [
    {
      label: 'Total Internships',
      value: stats?.total_internships ?? 0,
      icon: '💼',
      color: 'blue',
    },
    {
      label: 'Published Internships',
      value: stats?.published_internships ?? 0,
      icon: '✅',
      color: 'green',
    },
    {
      label: 'Awaiting Review',
      value: stats?.pending_review ?? 0,
      icon: '⏳',
      color: 'amber',
    },
    {
      label: 'Closed Internships',
      value: stats?.closed_internships ?? 0,
      icon: '📁',
      color: 'purple',
    },
    {
      label: 'Answer Feedback',
      value: stats?.feedback_count ?? 0,
      icon: '⭐',
      color: 'blue',
    },
    {
      label: 'Unresolved Questions',
      value: stats?.unresolved_questions ?? 0,
      icon: '❓',
      color: 'amber',
    },
    ...(admin?.is_superuser
      ? [
          {
            label: 'Pending Admin Requests',
            value: stats?.pending_admin_requests ?? 0,
            icon: '👤',
            color: 'amber',
          },
        ]
      : []),
  ]

  const statColors = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
  }

  return (
    <>

      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-400">
          Administration Center
        </p>

        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          Dashboard Overview
        </h2>

        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Manage CampusWise and monitor platform activities.
        </p>
      </div>

      <div className="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {statCards.map((card) => (
          <div
            key={card.label}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-cyan-300 hover:shadow-lg hover:shadow-cyan-500/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cyan-800 dark:hover:shadow-cyan-950/30"
          >

            <div className="mb-5 flex items-center justify-between">

              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {card.label}
              </p>

              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl transition-transform duration-300 group-hover:scale-110 ${statColors[card.color]}`}
              >
                {card.icon}
              </span>

            </div>

            <p className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {card.value}
            </p>

          </div>
        ))}

      </div>

      <div className="mb-5">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Management Sections
        </h3>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Select a section to manage a specific part of CampusWise.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {sections
          .filter((section) => section.path !== '/admin')
          .map((section) => (
            <button
              key={section.path}
              onClick={() => navigate(section.path)}
              className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-cyan-400 hover:shadow-xl hover:shadow-cyan-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cyan-700 dark:hover:shadow-cyan-950/40 dark:focus-visible:ring-offset-slate-950"
            >

              <div className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-blue-500 to-cyan-400 transition-transform duration-300 group-hover:scale-x-100" />

              <div className="flex items-start justify-between">

                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-3xl transition-all duration-300 group-hover:scale-110 group-hover:bg-cyan-50 dark:bg-slate-800 dark:group-hover:bg-cyan-950">
                  {section.icon}
                </span>

                <span className="text-lg text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-cyan-500 dark:text-slate-600 dark:group-hover:text-cyan-400">
                  →
                </span>

              </div>

              <h4 className="mt-5 text-lg font-bold text-slate-900 transition-colors duration-200 group-hover:text-blue-700 dark:text-white dark:group-hover:text-cyan-400">
                {section.label}
              </h4>

              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                {section.description}
              </p>

              <p className="mt-5 text-xs font-semibold text-blue-600 opacity-70 transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100 dark:text-cyan-400">
                Open section →
              </p>

            </button>
          ))}

      </div>

    </>
  )
}

export default AdminPanel
