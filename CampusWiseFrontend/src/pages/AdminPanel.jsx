
import { useEffect, useState } from 'react'
import { useOutletContext, useNavigate } from 'react-router-dom'
import api from '../services/api'

function AdminPanel() {
  const { admin, sections } = useOutletContext()
  const navigate = useNavigate()

  const [stats, setStats] = useState(null)

  useEffect(() => {
    const fetchStats = async () => {
      const results = await Promise.allSettled([
        api.get('/internships/admin/stats/'),
        api.get('/chatbot/chat/feedback/'),
        api.get('/chatbot/chat/unanswered/'),
        api.get('/students/admin/'),
        api.get('/events/admin/'),
      ])

      const getList = (data) => {
        if (Array.isArray(data)) return data
        if (Array.isArray(data?.results)) return data.results
        return []
      }

      const internshipStats =
        results[0].status === 'fulfilled'
          ? results[0].value.data
          : {}

      const feedback =
        results[1].status === 'fulfilled'
          ? getList(results[1].value.data)
          : []

      const unanswered =
        results[2].status === 'fulfilled'
          ? getList(results[2].value.data)
          : []

      const students =
        results[3].status === 'fulfilled'
          ? getList(results[3].value.data)
          : []

      const events =
        results[4].status === 'fulfilled'
          ? getList(results[4].value.data)
          : []

      setStats({
        ...internshipStats,
        feedback_count: feedback.length,
        unresolved_questions: unanswered.filter(
          (question) => !question.is_resolved
        ).length,
        total_students: students.length,
        published_events: events.filter(
          (event) => event.is_published === true
        ).length,
      })

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(
            `Could not load admin statistics (${index}):`,
            result.reason
          )
        }
      })
    }

    fetchStats()
  }, [])

  const statCards = [
    {
      label: 'Students',
      value: stats?.total_students ?? 0,
      icon: '🎓',
    },
    {
      label: 'Published Events',
      value: stats?.published_events ?? 0,
      icon: '📅',
    },
    {
      label: 'Total Internships',
      value: stats?.total_internships ?? 0,
      icon: '💼',
    },
    {
      label: 'Published Internships',
      value: stats?.published_internships ?? 0,
      icon: '✓',
    },
    {
      label: 'Awaiting Review',
      value: stats?.pending_review ?? 0,
      icon: '⏳',
    },
    {
      label: 'Closed Internships',
      value: stats?.closed_internships ?? 0,
      icon: '📁',
    },
    {
      label: 'Answer Feedback',
      value: stats?.feedback_count ?? 0,
      icon: '⭐',
    },
    {
      label: 'Unresolved Questions',
      value: stats?.unresolved_questions ?? 0,
      icon: '❓',
    },
    ...(admin?.is_superuser
      ? [
          {
            label: 'Pending Admin Requests',
            value: stats?.pending_admin_requests ?? 0,
            icon: '👤',
          },
        ]
      : []),
  ]

  return (
    <div className="mx-auto max-w-7xl">

      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
          Administration Center
        </p>

        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Dashboard Overview
        </h2>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your CampusWise platform and monitor activities.
        </p>
      </div>

      <section className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Management Sections
            </h3>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Select a section to manage CampusWise.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sections
            .filter((section) => section.path !== '/admin')
            .map((section) => (
              <button
                key={section.path}
                onClick={() => navigate(section.path)}
                className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left transition-all duration-200 hover:border-cyan-400 hover:bg-cyan-50/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cyan-700 dark:hover:bg-cyan-950/20"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl transition-colors group-hover:bg-cyan-100 dark:bg-slate-800 dark:group-hover:bg-cyan-950">
                  {section.icon}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800 group-hover:text-cyan-700 dark:text-slate-100 dark:group-hover:text-cyan-400">
                    {section.label}
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                    {section.description}
                  </span>
                </span>

                <span className="shrink-0 text-lg text-slate-300 transition-transform group-hover:translate-x-1 group-hover:text-cyan-500 dark:text-slate-600 dark:group-hover:text-cyan-400">
                  →
                </span>
              </button>
            ))}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Platform Statistics
          </h3>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            A quick overview of CampusWise activity.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg dark:bg-slate-800">
                {card.icon}
              </span>

              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>

                <p className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">
                  {stats === null ? '—' : card.value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

    </div>
  )
}

export default AdminPanel
