
import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import api from '../services/api'

function AdminRequests() {
  const navigate = useNavigate()
  const { admin } = useOutletContext()

  const [requests, setRequests] = useState([])
  const [filter, setFilter] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)

  const [rejectingRequest, setRejectingRequest] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')

  useEffect(() => {
    if (!admin?.is_superuser) {
      navigate('/admin', { replace: true })
      return
    }

    fetchRequests()
  }, [admin, navigate])

  const fetchRequests = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/auth/admin/requests/')

      const data = response.data
      setRequests(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Failed to load admin registration requests.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (requestId) => {
    try {
      setActionLoading(requestId)
      setError('')

      await api.post(`/auth/admin/requests/${requestId}/approve/`)

      await fetchRequests()
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Failed to approve this request.'
      )
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectingRequest) return

    try {
      setActionLoading(rejectingRequest.id)
      setError('')

      await api.post(
        `/auth/admin/requests/${rejectingRequest.id}/reject/`,
        { reason: rejectionReason }
      )

      setRejectingRequest(null)
      setRejectionReason('')

      await fetchRequests()
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Failed to reject this request.'
      )
    } finally {
      setActionLoading(null)
    }
  }

  const filteredRequests = requests.filter((request) => {
    if (filter === 'all') return true
    return request.status === filter
  })

  const pendingCount = requests.filter(
    (request) => request.status === 'pending'
  ).length

  const approvedCount = requests.filter(
    (request) => request.status === 'approved'
  ).length

  const rejectedCount = requests.filter(
    (request) => request.status === 'rejected'
  ).length

  const formatDate = (date) => {
    if (!date) return '—'
    return new Date(date).toLocaleString()
  }

  const getStatusStyle = (status) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
      case 'rejected':
        return 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
      default:
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300'
    }
  }

  if (!admin?.is_superuser) {
    return null
  }

  return (
    <div className="mx-auto max-w-7xl">

      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
          Admin Requests
        </h2>
        <p className="mt-1 text-gray-500 dark:text-gray-400">
          Review and manage admin registration applications.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Pending Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-yellow-600">
            {pendingCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Approved Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-green-600">
            {approvedCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Rejected Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-red-600">
            {rejectedCount}
          </p>
        </div>

      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">

        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

          <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
            Registration Applications
          </h3>

          <div className="flex flex-wrap items-center gap-2">

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All Requests</option>
            </select>

            <button
              onClick={fetchRequests}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition hover:bg-blue-700"
            >
              Refresh
            </button>

          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-gray-500 dark:text-gray-400">
            Loading requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-gray-600 dark:text-gray-300">
              No requests found.
            </p>
            <p className="mt-1 text-sm text-gray-400">
              There are no applications under this filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-gray-50 text-gray-600 dark:bg-slate-800 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Review Details</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200 dark:divide-slate-700">

                {filteredRequests.map((request) => (
                  <tr
                    key={request.id}
                    className="hover:bg-gray-50 dark:hover:bg-slate-800/60"
                  >

                    <td className="px-4 py-4 font-medium text-gray-800 dark:text-gray-200">
                      {request.student_id}
                    </td>

                    <td className="px-4 py-4 text-gray-600 dark:text-gray-300">
                      {request.email}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-gray-600 dark:text-gray-300">
                      {formatDate(request.created_at)}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${getStatusStyle(request.status)}`}
                      >
                        {request.status}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-gray-500 dark:text-gray-400">
                      {request.rejection_reason && (
                        <p>
                          Reason: {request.rejection_reason}
                        </p>
                      )}

                      {request.reviewed_at && (
                        <p className="mt-1 text-xs">
                          Reviewed: {formatDate(request.reviewed_at)}
                        </p>
                      )}

                      {!request.rejection_reason && !request.reviewed_at && '—'}
                    </td>

                    <td className="px-4 py-4">

                      {request.status === 'pending' ? (
                        <div className="flex flex-wrap gap-2">

                          <button
                            onClick={() => handleApprove(request.id)}
                            disabled={actionLoading !== null}
                            className="rounded-lg bg-green-600 px-3 py-1.5 text-xs text-white transition hover:bg-green-700 disabled:opacity-50"
                          >
                            {actionLoading === request.id
                              ? 'Please wait...'
                              : 'Approve'}
                          </button>

                          <button
                            onClick={() => {
                              setRejectingRequest(request)
                              setRejectionReason('')
                            }}
                            disabled={actionLoading !== null}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white transition hover:bg-red-700 disabled:opacity-50"
                          >
                            Reject
                          </button>

                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">
                          No actions available
                        </span>
                      )}

                    </td>

                  </tr>
                ))}

              </tbody>
            </table>

          </div>
        )}

      </div>

      {rejectingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">

            <h3 className="text-lg font-bold text-gray-800 dark:text-white">
              Reject Admin Request
            </h3>

            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              You are rejecting the application from{' '}
              <strong>{rejectingRequest.email}</strong>.
            </p>

            <label className="mb-2 mt-5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Rejection Reason (Optional)
            </label>

            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
              placeholder="Enter a reason for rejecting this application..."
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="mt-5 flex justify-end gap-3">

              <button
                onClick={() => setRejectingRequest(null)}
                disabled={actionLoading !== null}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-slate-700 dark:text-gray-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                onClick={handleReject}
                disabled={actionLoading !== null}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading === rejectingRequest.id
                  ? 'Rejecting...'
                  : 'Confirm Rejection'}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  )
}

export default AdminRequests
