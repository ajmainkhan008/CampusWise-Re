
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'

function Login() {
  const navigate = useNavigate()

  const [loginMode, setLoginMode] = useState('student')
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const getErrorMessage = (err) => {
    const data = err.response?.data

    if (typeof data?.detail === 'string') return data.detail
    if (typeof data?.message === 'string') return data.message

    if (Array.isArray(data?.non_field_errors)) {
      return data.non_field_errors.join(' ')
    }

    if (typeof data?.non_field_errors === 'string') {
      return data.non_field_errors
    }

    if (data && typeof data === 'object') {
      const firstError = Object.values(data).flat()[0]
      if (typeof firstError === 'string') return firstError
    }

    return 'Invalid ID or password. Please try again.'
  }

  const clearLoginData = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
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
        clearLoginData()
        setError('This is not an admin account. Please use Student Login.')
        return
      }

      if (loginMode === 'student' && isAdmin) {
        clearLoginData()
        setError('This is an admin account. Please use Admin Login.')
        return
      }

      if (isAdmin) {
        navigate('/admin')
      } else {
        navigate('/dashboard')
      }

    } catch (err) {
      clearLoginData()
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

  const handleGuestLogin = () => {
    clearLoginData()
    setError('')
    navigate('/guest-chat')
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 transition-colors dark:bg-slate-950">

      <div className="absolute right-5 top-5">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl transition-colors dark:bg-slate-900 dark:shadow-black/30">

        <div className="mb-8 text-center">
          <h1 className="flex justify-center">
            <CampusWiseLogo size="md" showTagline={false} />
          </h1>

          <p className="mt-2 text-gray-500 dark:text-slate-400">
            Your university, one step ahead.
          </p>
        </div>

        <h2 className="mb-2 text-2xl font-bold text-gray-800 dark:text-white">
          Welcome Back
        </h2>

        <p className="mb-6 text-sm text-gray-500 dark:text-slate-400">
          Sign in to your {loginMode} account.
        </p>

        <div className="mb-6 grid grid-cols-2 rounded-lg bg-gray-100 p-1 dark:bg-slate-800">

          <button
            type="button"
            onClick={() => handleModeChange('student')}
            className={`rounded-md py-2 font-semibold transition ${
              loginMode === 'student'
                ? 'bg-blue-700 text-white shadow dark:bg-cyan-600'
                : 'text-gray-600 hover:text-blue-700 dark:text-slate-300 dark:hover:text-cyan-400'
            }`}
          >
            Student Login
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('admin')}
            className={`rounded-md py-2 font-semibold transition ${
              loginMode === 'admin'
                ? 'bg-blue-700 text-white shadow dark:bg-cyan-600'
                : 'text-gray-600 hover:text-blue-700 dark:text-slate-300 dark:hover:text-cyan-400'
            }`}
          >
            Admin Login
          </button>

        </div>

        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-slate-300">
              {loginMode === 'admin' ? 'Admin ID' : 'Student ID'}
            </label>

            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Enter your ID"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-500 dark:focus:ring-cyan-900 dark:disabled:bg-slate-700"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-slate-300">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-500 dark:focus:ring-cyan-900 dark:disabled:bg-slate-700"
            />
          </div>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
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
            className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-cyan-600 dark:hover:bg-cyan-500"
          >
            {loading
              ? 'Signing in...'
              : loginMode === 'admin'
                ? 'Login as Admin'
                : 'Login'}
          </button>

        </form>

        <div className="mt-5">

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-gray-200 dark:border-slate-700"></div>

            <span className="mx-3 text-xs text-gray-400 dark:text-slate-500">
              OR
            </span>

            <div className="flex-grow border-t border-gray-200 dark:border-slate-700"></div>
          </div>

          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={loading}
            className="mt-5 w-full rounded-lg border border-blue-700 bg-white py-3 font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-cyan-500 dark:bg-slate-900 dark:text-cyan-400 dark:hover:bg-slate-800"
          >
            Continue as Guest
          </button>

          <p className="mt-2 text-center text-xs text-gray-500 dark:text-slate-400">
            Access the CampusWise chatbot and explore general university information without an account.
          </p>

        </div>

        {loginMode === 'student' ? (
          <p className="mt-6 text-center text-sm text-gray-600 dark:text-slate-400">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-blue-700 hover:underline dark:text-cyan-400"
            >
              Register
            </Link>
          </p>
        ) : (
          <p className="mt-6 text-center text-sm text-gray-600 dark:text-slate-400">
            Don't have an admin account?{' '}
            <Link
              to="/admin/register"
              className="font-semibold text-blue-700 hover:underline dark:text-cyan-400"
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
