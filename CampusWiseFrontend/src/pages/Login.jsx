
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'

function Login() {
  const navigate = useNavigate()

  const [loginMode, setLoginMode] = useState('student')
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const getErrorMessage = (err) => {
    const data = err.response?.data

    if (typeof data?.detail === 'string') {
      return data.detail
    }

    if (typeof data?.message === 'string') {
      return data.message
    }

    if (Array.isArray(data?.non_field_errors)) {
      return data.non_field_errors.join(' ')
    }

    if (typeof data?.non_field_errors === 'string') {
      return data.non_field_errors
    }

    if (data && typeof data === 'object') {
      const firstError = Object.values(data).flat()[0]

      if (typeof firstError === 'string') {
        return firstError
      }
    }

    return 'Invalid ID or password. Please try again.'
  }

  const handleLogin = async (e) => {
    e.preventDefault()

    if (loading) return

    setError('')
    setLoading(true)

    try {
      const response = await api.post('/auth/login/', {
        student_id: studentId.trim(),
        password: password,
      })

      localStorage.setItem('access', response.data.access)
      localStorage.setItem('refresh', response.data.refresh)
      localStorage.setItem('student_id', studentId.trim())

      const profileResponse = await api.get('/auth/me/')

      const user = profileResponse.data

      const isAdmin =
        user.role === 'admin' ||
        user.is_superuser === true

      if (loginMode === 'admin' && !isAdmin) {
        localStorage.removeItem('access')
        localStorage.removeItem('refresh')
        localStorage.removeItem('student_id')

        setError(
          'This is not an admin account. Please use Student Login.'
        )
        return
      }

      if (loginMode === 'student' && isAdmin) {
        localStorage.removeItem('access')
        localStorage.removeItem('refresh')
        localStorage.removeItem('student_id')

        setError(
          'This is an admin account. Please use Admin Login.'
        )
        return
      }

      if (isAdmin) {
        navigate('/admin')
      } else {
        navigate('/dashboard')
      }

    } catch (err) {
      localStorage.removeItem('access')
      localStorage.removeItem('refresh')
      localStorage.removeItem('student_id')

      console.error('Login error:', err)

      setError(getErrorMessage(err))

    } finally {
      setLoading(false)
    }
  }

  const handleModeChange = (mode) => {
    setLoginMode(mode)
    setError('')
    setPassword('')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-blue-700">
            CampusWise
          </h1>

          <p className="mt-2 text-gray-500">
            Your university, one step ahead.
          </p>
        </div>

        <h2 className="mb-2 text-2xl font-bold text-gray-800">
          Welcome Back
        </h2>

        <p className="mb-6 text-sm text-gray-500">
          Sign in to your {loginMode} account.
        </p>

        {/* Login Mode Selection */}
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-gray-100 p-1">

          <button
            type="button"
            onClick={() => handleModeChange('student')}
            className={`rounded-md py-2 font-semibold transition ${
              loginMode === 'student'
                ? 'bg-blue-700 text-white shadow'
                : 'text-gray-600 hover:text-blue-700'
            }`}
          >
            Student Login
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('admin')}
            className={`rounded-md py-2 font-semibold transition ${
              loginMode === 'admin'
                ? 'bg-blue-700 text-white shadow'
                : 'text-gray-600 hover:text-blue-700'
            }`}
          >
            Admin Login
          </button>

        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              {loginMode === 'admin' ? 'Admin ID' : 'Student ID'}
            </label>

            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Enter your ID"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
            />
          </div>

          {/* Persistent Error Message */}
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700"
            >
              <div className="flex items-start gap-2">
                <span className="text-lg">⚠️</span>
                <p>{error}</p>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? 'Signing in...'
              : loginMode === 'admin'
                ? 'Login as Admin'
                : 'Login'}
          </button>

        </form>

        {/* Registration Link */}
        {loginMode === 'student' ? (
          <p className="mt-6 text-center text-sm text-gray-600">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-blue-700 hover:underline"
            >
              Register
            </Link>
          </p>
        ) : (
          <p className="mt-6 text-center text-sm text-gray-600">
            Don't have an admin account?{' '}
            <Link
              to="/admin/register"
              className="font-semibold text-blue-700 hover:underline"
            >
              Register as Admin
            </Link>
          </p>
        )}

      </div>
    </div>
  )
}

export default Login
