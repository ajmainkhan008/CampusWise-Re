import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import CampusWiseLoginShell from '../components/CampusWiseLoginShell'

function Login() {
  const navigate = useNavigate()

  const [loginMode, setLoginMode] = useState('student')
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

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

      const isAdmin = user.role === 'admin' || user.is_superuser === true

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
    setShowPassword(false)
  }

  const handleGuestLogin = () => {
    if (loading) return
    clearLoginData()
    setError('')
    navigate('/guest-chat')
  }

  const tabClass = (active) =>
    `flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition-all sm:text-base ${
      active
        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 dark:bg-blue-500'
        : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white'
    }`

  return (
    <CampusWiseLoginShell
      title="Welcome Back"
      subtitle={`Sign in to your ${loginMode} account`}
      onGuestLogin={handleGuestLogin}
      guestDisabled={loading}
    >
      <div className="mb-7 grid grid-cols-2 gap-1 rounded-2xl bg-blue-50/80 p-1.5 dark:bg-slate-800/85">
        <button
          type="button"
          onClick={() => handleModeChange('student')}
          aria-pressed={loginMode === 'student'}
          disabled={loading}
          className={tabClass(loginMode === 'student')}
        >
          <span aria-hidden="true">🎓</span> Student Login
        </button>
        <button
          type="button"
          onClick={() => handleModeChange('admin')}
          aria-pressed={loginMode === 'admin'}
          disabled={loading}
          className={tabClass(loginMode === 'admin')}
        >
          <span aria-hidden="true">🛡️</span> Admin Login
        </button>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label htmlFor="cw-login-id" className="mb-2 block text-sm font-semibold text-slate-900 dark:text-slate-100">
            {loginMode === 'admin' ? 'Admin ID' : 'Student ID'}
          </label>
          <input
            id="cw-login-id"
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            placeholder="Enter your ID"
            autoComplete="username"
            required
            disabled={loading}
            className="cw-login-input disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="cw-login-password" className="mb-2 block text-sm font-semibold text-slate-900 dark:text-slate-100">
            Password
          </label>
          <div className="relative">
            <input
              id="cw-login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={loading}
              className="cw-login-input pr-20 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-3 my-auto h-fit rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-700"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="cw-login-submit mt-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Signing in...' : loginMode === 'admin' ? 'Login as Admin →' : 'Login →'}
        </button>
      </form>

      {loginMode === 'student' ? (
        <p className="mt-7 text-center text-sm text-slate-600 dark:text-slate-300">
          Don't have an account?{' '}
          <Link to="/register" className="font-bold text-blue-700 hover:underline dark:text-blue-300">
            Register
          </Link>
        </p>
      ) : (
        <p className="mt-7 text-center text-sm text-slate-600 dark:text-slate-300">
          Don't have an admin account?{' '}
          <Link to="/admin/register" className="font-bold text-blue-700 hover:underline dark:text-blue-300">
            Register as Admin
          </Link>
        </p>
      )}
    </CampusWiseLoginShell>
  )
}

export default Login
