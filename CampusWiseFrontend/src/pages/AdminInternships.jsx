
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

function AdminInternships() {
  const GMAIL_CREDENTIALS_ERROR = 'Gmail OAuth credentials file was not found.'

  const [stats, setStats] = useState({
    total_internships: 0,
    published_internships: 0,
    pending_review: 0,
    closed_internships: 0,
    rejected_imports: 0,
  })

  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [drafts, setDrafts] = useState([])
  const [publishedList, setPublishedList] = useState([])
  const [closedList, setClosedList] = useState([])
  const [historyList, setHistoryList] = useState([])

  const [importForm, setImportForm] = useState({
    email_subject: '',
    sender_email: 'cdc@diu.edu.bd',
    original_email_content: '',
    source_link: '',
  })

  const [importing, setImporting] = useState(false)
  const [duplicateWarning, setDuplicateWarning] = useState(null)

  // Gmail connection and synchronization states
  const [gmailConnecting, setGmailConnecting] = useState(false)
  const [gmailSyncing, setGmailSyncing] = useState(false)
  const [gmailNotice, setGmailNotice] = useState('')

  const [selectedDraft, setSelectedDraft] = useState(null)
  const [reviewFields, setReviewFields] = useState({
    company_name: '',
    position: '',
    description: '',
    eligibility: '',
    required_skills: '',
    location: '',
    employment_type: 'On-site',
    stipend: '',
    application_deadline: '',
    application_url: '',
    application_email: '',
    application_instructions: '',
  })

  const [rejecting, setRejecting] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const loadStats = async () => {
    try {
      const res = await api.get('/internships/admin/stats/')
      setStats(res.data)
    } catch (err) {
      console.error('Failed to load stats:', err)
    }
  }

  const loadTabData = async () => {
    setLoading(true)
    setError('')

    try {
      await loadStats()

      if (activeTab === 'pending') {
        const res = await api.get('/internships/admin/drafts/')
        setDrafts(res.data || [])
      } else if (activeTab === 'published') {
        const res = await api.get('/internships/?status=open')
        setPublishedList(res.data || [])
      } else if (activeTab === 'closed') {
        const res = await api.get('/internships/?status=closed')
        setClosedList(res.data || [])
      } else if (activeTab === 'history') {
        const res = await api.get('/internships/admin/history/')
        setHistoryList(res.data || [])
      }
    } catch (err) {
      console.error(err)
      setError('Could not load data for this section.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadTabData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  // Connect Gmail using the authenticated admin account
  const handleConnectGmail = async () => {
    setGmailConnecting(true)
    setError('')
    setGmailNotice('')
    setSuccessMsg('')

    try {
      const res = await api.get('/integrations/gmail/connect/')

      if (res.data?.authorization_url) {
        window.location.href = res.data.authorization_url
      } else {
        setError('Could not generate Google authorization URL.')
        setGmailConnecting(false)
      }
    } catch (err) {
      console.error('Gmail connection error:', err)

      const message =
        err.response?.data?.error ||
        'Failed to connect Gmail. Please try again.'

      if (message === GMAIL_CREDENTIALS_ERROR) {
        setGmailNotice(
          'Gmail OAuth credentials are not configured yet. Paste-importing CDC notices will continue to work normally.'
        )
      } else {
        setError(message)
      }

      setGmailConnecting(false)
    }
  }

  // Synchronize emails from the DIU SWE mailing list
  const handleSyncGmail = async () => {
    setGmailSyncing(true)
    setError('')
    setGmailNotice('')
    setSuccessMsg('')

    try {
      const res = await api.post('/integrations/gmail/sync/')
      const data = res.data

      setSuccessMsg(
        `Gmail synchronization completed! ` +
        `Emails checked: ${data.emails_checked}. ` +
        `New internship drafts created: ${data.drafts_created}. ` +
        `Duplicates skipped: ${data.duplicates_skipped}. ` +
        `Non-internship emails skipped: ${data.non_internships_skipped}. ` +
        `Unreliable extractions skipped: ${data.unreliable_extractions_skipped}.`
      )

      // Refresh dashboard statistics
      await loadStats()

      // Refresh pending drafts if the admin is viewing that tab
      if (activeTab === 'pending') {
        const draftsRes = await api.get('/internships/admin/drafts/')
        setDrafts(draftsRes.data || [])
      }

    } catch (err) {
      console.error('Gmail synchronization error:', err)

      const message =
        err.response?.data?.error ||
        'Gmail synchronization failed. Please check the backend terminal.'

      if (message === GMAIL_CREDENTIALS_ERROR) {
        setGmailNotice(
          'Gmail OAuth credentials are not configured yet. Paste-importing CDC notices will continue to work normally.'
        )
      } else {
        setError(message)
      }
    } finally {
      setGmailSyncing(false)
    }
  }

  const handleImportSubmit = async (e, allowDuplicate = false) => {
    if (e) e.preventDefault()

    setImporting(true)
    setError('')
    setSuccessMsg('')
    setDuplicateWarning(null)

    try {
      const payload = {
        ...importForm,
        allow_duplicate: allowDuplicate,
      }

      const res = await api.post('/internships/admin/import/', payload)

      setSuccessMsg(
        'Notice imported and extracted successfully! Ready for review.'
      )

      setImportForm({
        email_subject: '',
        sender_email: 'cdc@diu.edu.bd',
        original_email_content: '',
        source_link: '',
      })

      openDraftForReview(res.data)
      loadStats()
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.duplicate) {
        setDuplicateWarning(err.response.data)
      } else {
        setError(
          err.response?.data?.error ||
          'Failed to import notice. Please check inputs.'
        )
      }
    } finally {
      setImporting(false)
    }
  }

  const openDraftForReview = (draft) => {
    setSelectedDraft(draft)
    setRejecting(false)
    setRejectReason('')

    const ext = draft.extraction_result || {}

    setReviewFields({
      company_name: ext.company_name || '',
      position: ext.position || draft.email_subject || '',
      description: ext.description || draft.original_email_content || '',
      eligibility: ext.eligibility || '',
      required_skills: Array.isArray(ext.required_skills)
        ? ext.required_skills.join(', ')
        : ext.required_skills || '',
      location: ext.location || '',
      employment_type: ext.employment_type || 'On-site',
      stipend: ext.stipend || '',
      application_deadline: ext.application_deadline || '',
      application_url: ext.application_url || draft.source_link || '',
      application_email: ext.application_email || '',
      application_instructions: ext.application_instructions || '',
    })
  }

  const handleSaveDraft = async () => {
    if (!selectedDraft) return

    try {
      const skillsArray = reviewFields.required_skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      const updatedResult = {
        ...selectedDraft.extraction_result,
        ...reviewFields,
        required_skills: skillsArray,
      }

      const res = await api.patch(
        `/internships/admin/drafts/${selectedDraft.id}/`,
        { extraction_result: updatedResult }
      )

      setSelectedDraft(res.data)
      alert('Draft changes saved successfully.')
      loadTabData()
    } catch {
      alert('Failed to save draft.')
    }
  }

  const handleApproveDraft = async () => {
    if (!selectedDraft) return

    if (
      selectedDraft.extraction_status === 'not_internship' &&
      !reviewFields.is_internship_correction
    ) {
      alert(
        'This notice was classified as NOT an internship. You must explicitly check the Administrative Correction box before approving.'
      )
      return
    }

    if (
      !reviewFields.company_name.trim() ||
      !reviewFields.position.trim()
    ) {
      alert(
        'Company Name and Position Title are required before approving.'
      )
      return
    }

    if (
      !window.confirm(
        `Are you sure you want to approve and publish "${reviewFields.position}" to students?`
      )
    ) {
      return
    }

    try {
      const skillsArray = reviewFields.required_skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      const payload = {
        is_internship_correction: !!reviewFields.is_internship_correction,
        fields: {
          ...reviewFields,
          required_skills: skillsArray,
        },
      }

      await api.post(
        `/internships/admin/drafts/${selectedDraft.id}/approve/`,
        payload
      )

      alert('Internship approved and published successfully!')
      setSelectedDraft(null)
      loadTabData()
    } catch (err) {
      alert(
        err.response?.data?.error ||
        'Failed to approve internship.'
      )
    }
  }

  const handleRejectDraft = async () => {
    if (!selectedDraft) return

    try {
      await api.post(
        `/internships/admin/drafts/${selectedDraft.id}/reject/`,
        {
          reason:
            rejectReason ||
            'Rejected by administrator during verification.',
        }
      )

      alert('Draft notice marked as rejected.')
      setSelectedDraft(null)
      loadTabData()
    } catch {
      alert('Failed to reject notice.')
    }
  }

  const handleToggleStatus = async (internship) => {
    const newStatus =
      internship.status === 'open' ? 'closed' : 'open'

    try {
      await api.patch(
        `/internships/admin/manage/${internship.id}/`,
        { status: newStatus }
      )

      loadTabData()
    } catch {
      alert('Failed to update status.')
    }
  }

  const handleDeleteInternship = async (internshipId) => {
    if (
      !window.confirm(
        'Are you sure you want to permanently delete this internship?'
      )
    ) {
      return
    }

    try {
      await api.delete(
        `/internships/admin/manage/${internshipId}/`
      )
      loadTabData()
    } catch {
      alert('Failed to delete internship.')
    }
  }

  const inputClass =
    'mt-1 w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-800 outline-none focus:border-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200'

  const labelClass =
    'block text-sm font-semibold text-gray-700 dark:text-gray-300'

  const cardClass =
    'rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900'

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 pb-20 md:px-8">

      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Internship Management
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Import CDC notices, review applications, and manage published internships.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-2 dark:border-slate-700">
        {[
          { id: 'overview', label: '📊 Overview' },
          { id: 'import', label: '📥 Import CDC Email' },
          { id: 'pending', label: `⏳ Pending Review (${stats.pending_review})` },
          { id: 'published', label: `✅ Published (${stats.published_internships})` },
          { id: 'closed', label: `📁 Closed (${stats.closed_internships})` },
          { id: 'history', label: '📜 Import History' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              activeTab === tab.id
                ? 'bg-blue-700 text-white shadow-sm'
                : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800 dark:bg-slate-800 dark:text-gray-300 dark:hover:bg-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {gmailNotice && (
        <div
          role="status"
          className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300"
        >
          <p className="font-semibold">Gmail setup notice</p>
          <p className="mt-1">{gmailNotice}</p>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
          {successMsg}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[
              {
                label: 'Total Notices',
                value: stats.total_internships,
                border: 'border-blue-600',
                text: 'text-gray-900 dark:text-white',
              },
              {
                label: 'Published Live',
                value: stats.published_internships,
                border: 'border-green-600',
                text: 'text-green-700 dark:text-green-400',
              },
              {
                label: 'Pending Review',
                value: stats.pending_review,
                border: 'border-amber-500',
                text: 'text-amber-600 dark:text-amber-400',
              },
              {
                label: 'Closed / Expired',
                value: stats.closed_internships,
                border: 'border-gray-400',
                text: 'text-gray-700 dark:text-gray-300',
              },
              {
                label: 'Rejected Imports',
                value: stats.rejected_imports,
                border: 'border-red-500',
                text: 'text-red-600 dark:text-red-400',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border-t-4 ${item.border} bg-white p-5 shadow-sm dark:bg-slate-900`}
              >
                <p className="text-xs font-semibold uppercase text-gray-400">
                  {item.label}
                </p>
                <p className={`mt-2 text-3xl font-extrabold ${item.text}`}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className={cardClass}>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Admin Workflow Shortcuts
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Import CDC notices, synchronize DIU SWE mailing list emails, review AI extractions, or manage published postings.
            </p>

            <div className="mt-6 flex flex-wrap gap-4">
              <button
                onClick={() => setActiveTab('import')}
                className="rounded-xl bg-blue-700 px-6 py-3 font-semibold text-white shadow transition hover:bg-blue-800"
              >
                📥 Paste New CDC Email Notice
              </button>

              <button
                onClick={() => setActiveTab('pending')}
                className="rounded-xl border border-blue-600 px-6 py-3 font-semibold text-blue-700 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-slate-800"
              >
                ⏳ Review Pending Queue ({stats.pending_review})
              </button>

              <button
                onClick={() => setActiveTab('published')}
                className="rounded-xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-slate-600 dark:text-gray-300 dark:hover:bg-slate-800"
              >
                📋 Manage Published Listings
              </button>

              <button
                onClick={handleConnectGmail}
                disabled={gmailConnecting || gmailSyncing}
                className="rounded-xl bg-red-600 px-6 py-3 font-semibold text-white shadow transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {gmailConnecting
                  ? 'Connecting to Gmail...'
                  : '📧 Connect Gmail'}
              </button>

              <button
                onClick={handleSyncGmail}
                disabled={gmailSyncing || gmailConnecting}
                className="rounded-xl bg-green-700 px-6 py-3 font-semibold text-white shadow transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {gmailSyncing
                  ? '⏳ Synchronizing Emails...'
                  : '🔄 Sync Gmail'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'import' && (
        <div className={cardClass}>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Import CDC Email Notice
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Paste the text of an internship announcement email received from the university CDC. Groq AI will automatically extract key structured fields and create a draft for your verification.
          </p>

          {duplicateWarning && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <h4 className="font-bold">
                ⚠️ Duplicate Notice Detected
              </h4>
              <p className="mt-1 text-sm">
                {duplicateWarning.message} (Previous Import ID: #{duplicateWarning.existing_id} - "{duplicateWarning.existing_subject}")
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleImportSubmit(null, true)}
                  disabled={importing}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  Import Anyway (Allow Duplicate)
                </button>

                <button
                  type="button"
                  onClick={() => setDuplicateWarning(null)}
                  className="rounded-lg border bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleImportSubmit} className="mt-6 space-y-5">
            <div>
              <label className={labelClass}>
                Email Subject *
              </label>
              <input
                type="text"
                required
                value={importForm.email_subject}
                onChange={(e) =>
                  setImportForm({
                    ...importForm,
                    email_subject: e.target.value,
                  })
                }
                placeholder="e.g. Internship Opportunity for Software Engineering at BrainStation 23"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Sender Email (Optional)
                </label>
                <input
                  type="email"
                  value={importForm.sender_email}
                  onChange={(e) =>
                    setImportForm({
                      ...importForm,
                      sender_email: e.target.value,
                    })
                  }
                  placeholder="cdc@diu.edu.bd"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Source Notice Link (Optional)
                </label>
                <input
                  type="url"
                  value={importForm.source_link}
                  onChange={(e) =>
                    setImportForm({
                      ...importForm,
                      source_link: e.target.value,
                    })
                  }
                  placeholder="https://cdc.diu.edu.bd/notices/..."
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Original Email Content *
              </label>
              <textarea
                required
                rows={10}
                value={importForm.original_email_content}
                onChange={(e) =>
                  setImportForm({
                    ...importForm,
                    original_email_content: e.target.value,
                  })
                }
                placeholder="Paste the full raw email text as received from CDC here..."
                className={`${inputClass} font-mono`}
              />
            </div>

            <button
              type="submit"
              disabled={importing}
              className="rounded-xl bg-blue-700 px-8 py-3.5 font-bold text-white shadow-md transition hover:bg-blue-800 disabled:opacity-60"
            >
              {importing
                ? '🤖 Extracting with Groq AI...'
                : '✨ Import & Extract Information'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'pending' && (
        <div className={cardClass}>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Pending Review Queue ({drafts.length})
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            All imported emails remain in draft state until reviewed and approved by an administrator.
          </p>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading pending drafts...
            </p>
          ) : drafts.length === 0 ? (
            <div className="py-12 text-center text-gray-500 dark:text-gray-400">
              <span className="text-4xl">🎉</span>
              <p className="mt-2 font-semibold">
                No pending drafts to review.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {drafts.map((draft) => {
                const ext = draft.extraction_result || {}

                return (
                  <div
                    key={draft.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 p-5 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                          Draft #{draft.id}
                        </span>

                        <span
                          className={`rounded px-2 py-0.5 text-xs font-semibold ${
                            draft.extraction_status === 'success'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          Status: {draft.extraction_status}
                        </span>
                      </div>

                      <h4 className="mt-2 text-base font-bold text-gray-900 dark:text-white">
                        {ext.position || draft.email_subject}
                      </h4>

                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        Company:{' '}
                        <span className="font-semibold">
                          {ext.company_name || 'Pending Verification'}
                        </span>
                        {' • '}Deadline: {ext.application_deadline || 'None stated'}
                      </p>

                      <p className="mt-1 text-xs text-gray-400">
                        Imported on {new Date(draft.created_at).toLocaleString()}
                      </p>
                    </div>

                    <button
                      onClick={() => openDraftForReview(draft)}
                      className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
                    >
                      Review & Verify →
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'published' && (
        <div className={cardClass}>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Live Published Internships ({publishedList.length})
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            These postings are currently visible to enrolled students on their dashboard.
          </p>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading published listings...
            </p>
          ) : publishedList.length === 0 ? (
            <p className="py-12 text-center text-gray-500 dark:text-gray-400">
              No active published internships.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {publishedList.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 p-5 dark:border-slate-700"
                >
                  <div>
                    <h4 className="text-base font-bold text-gray-900 dark:text-white">
                      {item.position}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {item.company_name} • {item.location} • {item.employment_type}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Deadline:{' '}
                      <span className="font-semibold">
                        {item.application_deadline || 'Open'}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/internships/${item.id}`}
                      className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-slate-800"
                    >
                      View Public
                    </Link>

                    <button
                      onClick={() => handleToggleStatus(item)}
                      className="rounded-lg border border-amber-500 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-slate-800"
                    >
                      Mark as Closed
                    </button>

                    <button
                      onClick={() => handleDeleteInternship(item.id)}
                      className="rounded-lg border border-red-500 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-slate-800"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'closed' && (
        <div className={cardClass}>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Closed & Expired Internships ({closedList.length})
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Notices whose application deadline has expired or were manually marked closed.
          </p>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading closed listings...
            </p>
          ) : closedList.length === 0 ? (
            <p className="py-12 text-center text-gray-500 dark:text-gray-400">
              No closed internships in archive.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {closedList.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50 p-5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                        Closed
                      </span>
                      <h4 className="text-base font-bold text-gray-800 dark:text-white">
                        {item.position}
                      </h4>
                    </div>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                      {item.company_name} • Deadline: {item.application_deadline || 'Passed'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleStatus(item)}
                      className="rounded-lg border border-green-600 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:bg-slate-700"
                    >
                      Re-open
                    </button>

                    <button
                      onClick={() => handleDeleteInternship(item.id)}
                      className="rounded-lg border border-red-500 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-slate-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className={cardClass}>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Import & Verification Audit History
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Comprehensive log of all email imports, AI extraction statuses, and admin decisions.
          </p>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading audit history...
            </p>
          ) : historyList.length === 0 ? (
            <p className="py-12 text-center text-gray-500 dark:text-gray-400">
              No import history found.
            </p>
          ) : (
            <div className="mt-6 divide-y divide-gray-100 dark:divide-slate-700">
              {historyList.map((entry) => (
                <div key={entry.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      #{entry.id}: {entry.email_subject}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                        entry.import_status === 'approved'
                          ? 'bg-green-100 text-green-800'
                          : entry.import_status === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {entry.import_status}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Sender: {entry.sender_email || 'CDC Direct'} • Imported on {new Date(entry.created_at).toLocaleString()}
                  </p>

                  {entry.rejection_reason && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      Reason for rejection: {entry.rejection_reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <div className="relative my-8 flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900">

            <div className="flex items-center justify-between border-b border-gray-200 pb-4 dark:border-slate-700">
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  Verify & Edit Notice Draft #{selectedDraft.id}
                </h3>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Extraction Engine:{' '}
                  <span className="font-semibold">
                    {selectedDraft.extraction_status}
                  </span>
                </p>
              </div>

              <button
                onClick={() => setSelectedDraft(null)}
                className="text-2xl font-bold text-gray-400 hover:text-gray-600 dark:hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="mt-4 grid flex-1 grid-cols-1 gap-6 overflow-y-auto pr-2 md:grid-cols-2">

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                  Original Email Notice
                </h4>

                <div className="mt-3 space-y-2 text-xs text-gray-700 dark:text-gray-300">
                  <p>
                    <strong>Subject:</strong> {selectedDraft.email_subject}
                  </p>
                  <p>
                    <strong>Sender:</strong> {selectedDraft.sender_email || 'Unspecified'}
                  </p>

                  {selectedDraft.source_link && (
                    <p>
                      <strong>Source:</strong>{' '}
                      <a
                        href={selectedDraft.source_link}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-blue-600 underline"
                      >
                        {selectedDraft.source_link}
                      </a>
                    </p>
                  )}
                </div>

                <div className="mt-4">
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Raw Message Body
                  </label>
                  <pre className="h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-3 font-mono text-xs text-gray-700 dark:border-slate-600 dark:bg-slate-900 dark:text-gray-300">
                    {selectedDraft.original_email_content}
                  </pre>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Extracted Structured Information (Editable)
                </h4>

                {selectedDraft.extraction_status === 'not_internship' && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    <p className="flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                      ⚠️ Classified as Non-Internship Notice
                    </p>
                    <p className="mt-1">
                      This notice was classified as not an internship (e.g., permanent full-time vacancy or event).
                      To approve it as an internship, you must review all details and explicitly enable the administrative correction below.
                    </p>

                    <label className="mt-2.5 flex cursor-pointer items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={reviewFields.is_internship_correction || false}
                        onChange={(e) =>
                          setReviewFields({
                            ...reviewFields,
                            is_internship_correction: e.target.checked,
                          })
                        }
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>
                        Confirm administrative correction: Approve as an internship
                      </span>
                    </label>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Company Name *</label>
                    <input
                      type="text"
                      value={reviewFields.company_name}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          company_name: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Position Title *</label>
                    <input
                      type="text"
                      value={reviewFields.position}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          position: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Description *</label>
                  <textarea
                    rows={4}
                    value={reviewFields.description}
                    onChange={(e) =>
                      setReviewFields({
                        ...reviewFields,
                        description: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Workplace Type</label>
                    <select
                      value={reviewFields.employment_type}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          employment_type: e.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="On-site">On-site</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Location</label>
                    <input
                      type="text"
                      value={reviewFields.location}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          location: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Stipend</label>
                    <input
                      type="text"
                      value={reviewFields.stipend}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          stipend: e.target.value,
                        })
                      }
                      placeholder="e.g. 15,000 BDT or Unpaid"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Application Deadline (YYYY-MM-DD)
                    </label>
                    <input
                      type="date"
                      value={reviewFields.application_deadline}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          application_deadline: e.target.value,
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Required Skills (Comma separated)
                  </label>
                  <input
                    type="text"
                    value={reviewFields.required_skills}
                    onChange={(e) =>
                      setReviewFields({
                        ...reviewFields,
                        required_skills: e.target.value,
                      })
                    }
                    placeholder="Python, React, PostgreSQL"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>
                      Application Portal URL
                    </label>
                    <input
                      type="url"
                      value={reviewFields.application_url}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          application_url: e.target.value,
                        })
                      }
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Contact / HR Email
                    </label>
                    <input
                      type="email"
                      value={reviewFields.application_email}
                      onChange={(e) =>
                        setReviewFields({
                          ...reviewFields,
                          application_email: e.target.value,
                        })
                      }
                      placeholder="hr@company.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Application Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={reviewFields.application_instructions}
                    onChange={(e) =>
                      setReviewFields({
                        ...reviewFields,
                        application_instructions: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                {!rejecting ? (
                  <button
                    type="button"
                    onClick={() => setRejecting(true)}
                    className="rounded-lg border border-red-500 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                  >
                    Reject Notice
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Reason for rejection..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="rounded-lg border border-gray-300 bg-white p-2 text-xs text-gray-800 outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-gray-200"
                    />

                    <button
                      type="button"
                      onClick={handleRejectDraft}
                      className="rounded bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                    >
                      Confirm Reject
                    </button>

                    <button
                      type="button"
                      onClick={() => setRejecting(false)}
                      className="text-xs text-gray-500 underline dark:text-gray-400"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-slate-600 dark:text-gray-300 dark:hover:bg-slate-800"
                >
                  Save Draft
                </button>

                <button
                  type="button"
                  onClick={handleApproveDraft}
                  className="rounded-lg bg-green-600 px-6 py-2 text-xs font-bold text-white shadow hover:bg-green-700"
                >
                  Approve and Publish to Students
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </main>
  )
}

export default AdminInternships
