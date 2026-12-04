import { useState } from 'react'
import api from '../services/api'

function AdminRoutine() {
  const [isSyncing, setIsSyncing] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const handleSync = async () => {
    if (isSyncing) return

    setIsSyncing(true)
    setResult(null)
    setError('')

    try {
      const response = await api.post('/routine/admin/sync/')
      setResult(response.data)
    } catch (requestError) {
      const data = requestError.response?.data
      setError(
        data?.message ||
        data?.detail ||
        'Routine synchronization failed. Check the Django terminal for details.'
      )
      if (data?.output) {
        setResult({ output: data.output })
      }
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Class Routine</h1>
        <p className="mt-1 text-sm text-gray-600">
          Check DIU for the latest published B.Sc. in SWE class routine and update CampusWise.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Routine Synchronization
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          This runs the existing routine synchronization script. The current routine
          will only be replaced if the downloaded timetable passes the script's checks.
        </p>

        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSyncing ? 'Synchronizing...' : 'Sync Latest Routine'}
        </button>

        {isSyncing && (
          <p className="mt-3 text-sm text-gray-500">
            Please keep this page open. This may take a little while.
          </p>
        )}

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="font-medium text-red-700">{error}</p>
          </div>
        )}

        {result?.message && !error && (
          <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4">
            <p className="font-medium text-green-700">{result.message}</p>
          </div>
        )}

        {result?.output && (
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-semibold text-gray-800">
              Synchronization Output
            </h3>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-950 p-4 text-xs text-gray-100">
              {result.output}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminRoutine
