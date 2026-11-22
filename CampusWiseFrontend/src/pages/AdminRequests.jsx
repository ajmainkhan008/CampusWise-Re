
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'

function AdminRequests() {
  const navigate = useNavigate()

  const [requests, setRequests] = useState([])
  const [filter, setFilter] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)

  const [rejectingRequest, setRejectingRequest] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')

  useEffect(() => {
    checkAdminAccess()
  }, [])

  const checkAdminAccess = async () => {
    try {
      const response = await api.get('/auth/me/')

      if (!response.data.is_superuser) {
        navigate('/admin', { replace: true })
        return
      }

      await fetchRequests()
    } catch (err) {
      localStorage.removeItem('access')
      localStorage.removeItem('refresh')
      localStorage.removeItem('student_id')
      navigate('/', { replace: true })
    } finally {
      setCheckingAuth(false)
    }
  }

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
        return 'bg-green-100 text-green-700'
      case 'rejected':
        return 'bg-red-100 text-red-700'
      default:
        return 'bg-yellow-100 text-yellow-700'
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')
    navigate('/')
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Checking access...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">
            CampusWise Admin
          </h1>
          <p className="text-sm text-gray-500">
            Admin Registration Requests
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin')}
            className="px-4 py-2 rounded-lg border text-sm hover:bg-gray-50"
          >
            Back to Dashboard
          </button>

          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            Admin Requests
          </h2>
          <p className="text-gray-500 mt-1">
            Review and manage admin registration applications.
          </p>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">Pending Requests</p>
            <p className="text-3xl font-bold text-yellow-600 mt-2">
              {pendingCount}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">Approved Requests</p>
            <p className="text-3xl font-bold text-green-600 mt-2">
              {approvedCount}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">Rejected Requests</p>
            <p className="text-3xl font-bold text-red-600 mt-2">
              {rejectedCount}
            </p>
          </div>
        </div>

        {/* Requests */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <h3 className="text-lg font-semibold text-gray-800">
              Registration Applications
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All Requests</option>
              </select>

              <button
                onClick={fetchRequests}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700"
              >
                Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-4 text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center py-12 text-gray-500">
              Loading requests...
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-600 font-medium">
                No requests found.
              </p>
              <p className="text-sm text-gray-400 mt-1">
                There are no applications under this filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Student ID</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Review Details</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {filteredRequests.map((request) => (
                    <tr key={request.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4 font-medium text-gray-800">
                        {request.student_id}
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {request.email}
                      </td>

                      <td className="px-4 py-4 text-gray-600 whitespace-nowrap">
                        {formatDate(request.created_at)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${getStatusStyle(request.status)}`}
                        >
                          {request.status}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-gray-500">
                        {request.rejection_reason && (
                          <p>
                            Reason: {request.rejection_reason}
                          </p>
                        )}

                        {request.reviewed_at && (
                          <p className="text-xs mt-1">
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
                              className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs hover:bg-green-700 disabled:opacity-50"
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
                              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs hover:bg-red-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs">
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
      </main>

      {/* Reject Request Modal */}
      {rejectingRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-gray-800">
              Reject Admin Request
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              You are rejecting the application from{' '}
              <strong>{rejectingRequest.email}</strong>.
            </p>

            <label className="block text-sm font-medium text-gray-700 mt-5 mb-2">
              Rejection Reason (Optional)
            </label>

            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
              placeholder="Enter a reason for rejecting this application..."
              className="w-full border rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <div className="flex justify-end gap-3 mt-5">
              <button
                onClick={() => setRejectingRequest(null)}
                disabled={actionLoading !== null}
                className="px-4 py-2 rounded-lg border text-sm hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                onClick={handleReject}
                disabled={actionLoading !== null}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700 disabled:opacity-50"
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
