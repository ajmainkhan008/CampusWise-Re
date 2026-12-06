
import { useEffect, useMemo, useState } from 'react'
import api from '../services/api'

function AdminStudents() {
  const [students, setStudents] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [message, setMessage] = useState('')

  const fetchStudents = async () => {
    try {
      setError('')
      const response = await api.get('/students/admin/')
      setStudents(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      console.error('Could not load students:', err)
      setError('Could not load the student list. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStudents()
  }, [])

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return students

    return students.filter((student) =>
      `${student.name || ''} ${student.student_id || ''}`
        .toLowerCase()
        .includes(query)
    )
  }, [students, search])

  const handleDelete = async (student) => {
    const displayName = student.name?.trim() || 'this student'

    const confirmed = window.confirm(
      `Are you sure you want to delete ${displayName} (${student.student_id})?\n\nThis action cannot be undone.`
    )

    if (!confirmed) return

    try {
      setDeletingId(student.student_id)
      setError('')
      setMessage('')

      await api.delete(
        `/students/admin/${encodeURIComponent(student.student_id)}/`
      )

      setStudents((previous) =>
        previous.filter(
          (item) => item.student_id !== student.student_id
        )
      )

      setMessage('Student account deleted successfully.')
    } catch (err) {
      console.error('Could not delete student:', err)
      setError(
        err.response?.data?.detail ||
        err.response?.data?.error ||
        'Could not delete this student. Please try again.'
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-600 dark:text-cyan-400">
          Administration Center
        </p>

        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          Student Management
        </h2>

        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          View registered students and manage their accounts.
        </p>
      </div>

      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Total registered students
          </p>

          <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
            {students.length}
          </p>
        </div>

        <div className="w-full sm:max-w-sm">
          <label
            htmlFor="student-search"
            className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            Search students
          </label>

          <input
            id="student-search"
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or student ID..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {message && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-400">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
          <span>{error}</span>

          <button
            onClick={fetchStudents}
            className="shrink-0 font-semibold underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white">
            Registered Students
          </h3>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Only basic student information is displayed here.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 px-5 py-16 text-sm text-slate-500 dark:text-slate-400">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
            Loading students...
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl dark:bg-slate-800">
              🎓
            </div>

            <h4 className="font-semibold text-slate-800 dark:text-slate-200">
              {students.length === 0
                ? 'No students registered yet'
                : 'No matching students found'}
            </h4>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {students.length === 0
                ? 'Registered student accounts will appear here.'
                : 'Try searching with a different name or student ID.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-4 border-b border-slate-200 bg-slate-50 px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 md:grid">
              <span>Student</span>
              <span>Student ID</span>
              <span className="text-right">Action</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStudents.map((student) => (
                <div
                  key={student.student_id}
                  className="grid grid-cols-1 gap-4 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {student.profile_photo ? (
                      <img
                        src={student.profile_photo}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-lg text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          className="h-6 w-6"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="8" r="3.5" />
                          <path
                            d="M5 20c.7-3.5 3.1-5.5 7-5.5s6.3 2 7 5.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {student.name?.trim() || 'Name not provided'}
                      </p>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 md:hidden">
                        ID: {student.student_id}
                      </p>
                    </div>
                  </div>

                  <p className="hidden text-sm font-medium text-slate-600 dark:text-slate-300 md:block">
                    {student.student_id}
                  </p>

                  <div className="flex justify-end">
                    <button
                      onClick={() => handleDelete(student)}
                      disabled={deletingId === student.student_id}
                      className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      {deletingId === student.student_id
                        ? 'Deleting...'
                        : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
        Deleting a student permanently removes their account and associated student profile.
      </p>
    </div>
  )
}

export default AdminStudents
