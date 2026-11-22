
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'

export default function AdminRegister() {
  const navigate = useNavigate()

  const [form, setForm] = useState({
    student_id: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const update = (event) => {
    setForm(current => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    if (form.password.length < 8) {
      setError('Your password must contain at least 8 characters.')
      return
    }

    setLoading(true)

    try {
      await api.post('/auth/admin/register/', {
        student_id: form.student_id.trim(),
        email: form.email.trim(),
        password: form.password,
      })

      setSuccess(true)
    } catch (err) {
      const data = err.response?.data

      if (typeof data === 'string') {
        setError(data)
      } else if (data && typeof data === 'object') {
        const messages = Object.entries(data).map(([field, value]) => {
          const message = Array.isArray(value)
            ? value.join(' ')
            : String(value)

          return `${field}: ${message}`
        })

        setError(messages.join(' '))
      } else {
        setError('Could not submit your request. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">
            ✓
          </div>

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            Request submitted
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            Your admin registration request has been submitted successfully.
            A superuser must review and approve it before you can log in as an
            administrator.
          </p>

          <button
            onClick={() => navigate('/', { replace: true })}
            className="mt-7 w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Return to login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white">
            C
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
            Request Admin Access
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Submit your details for superuser approval.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <label className="block text-sm font-medium text-slate-700">
            Student ID
            <input
              required
              name="student_id"
              value={form.student_id}
              onChange={update}
              className={inputClass}
              placeholder="Enter your DIU student ID"
              autoComplete="username"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            University email
            <input
              required
              type="email"
              name="email"
              value={form.email}
              onChange={update}
              className={inputClass}
              placeholder="Enter your email address"
              autoComplete="email"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Password
            <input
              required
              type="password"
              name="password"
              value={form.password}
              onChange={update}
              className={inputClass}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Confirm password
            <input
              required
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={update}
              className={inputClass}
              placeholder="Enter your password again"
              autoComplete="new-password"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-700">
              {error}
            </p>
          )}

          <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">
            Submitting this form does not create an admin account immediately.
            Your request will remain pending until a Django superuser approves
            it.
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Submitting request...' : 'Submit admin request'}
          </button>

          <p className="text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link
              to="/"
              className="font-semibold text-blue-600 hover:text-blue-800"
            >
              Back to login
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
