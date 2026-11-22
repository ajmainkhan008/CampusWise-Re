
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

function AdminDocuments() {
  const fileInputRef = useRef(null)

  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  const fetchDocuments = async () => {
    try {
      setError('')
      const response = await api.get('/chatbot/documents/')
      setDocuments(response.data)
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Could not load documents. Please check your admin access.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [])

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    setError('')
    setSuccess('')

    if (!file) return

    if (file.type !== 'application/pdf') {
      setError('Please select a PDF file.')
      event.target.value = ''
      setSelectedFile(null)
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('The PDF must be smaller than 20 MB.')
      event.target.value = ''
      setSelectedFile(null)
      return
    }

    setSelectedFile(file)
  }

  const handleUpload = async (event) => {
    event.preventDefault()

    if (!selectedFile || uploading) return

    const formData = new FormData()
    formData.append('title', selectedFile.name.replace(/\.pdf$/i, ''))
    formData.append('file', selectedFile)

    setUploading(true)
    setError('')
    setSuccess('')

    try {
      const response = await api.post(
        '/chatbot/documents/upload/',
        formData
      )

      setSuccess(
        response.data.message ||
        'PDF uploaded successfully.'
      )

      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      await fetchDocuments()
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'PDF upload failed. Please try again.'
      )
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (documentId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this PDF? Its knowledge chunks will also be deleted.'
    )

    if (!confirmed) return

    setDeletingId(documentId)
    setError('')
    setSuccess('')

    try {
      await api.delete(`/chatbot/documents/${documentId}/`)

      setDocuments((previous) =>
        previous.filter((document) => document.id !== documentId)
      )

      setSuccess('Document deleted successfully.')
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Could not delete the document.'
      )
    } finally {
      setDeletingId(null)
    }
  }

  const getStatusStyle = (status) => {
    const styles = {
      completed: 'bg-green-100 text-green-700',
      processing: 'bg-blue-100 text-blue-700',
      pending: 'bg-yellow-100 text-yellow-700',
      failed: 'bg-red-100 text-red-700',
    }

    return styles[status] || 'bg-gray-100 text-gray-700'
  }

  const formatDate = (date) => {
    if (!date) return '—'

    return new Date(date).toLocaleString()
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-white px-6 py-5 shadow-sm md:px-10">
        <div>
          <h1 className="text-2xl font-bold text-blue-700">
            CampusWise
          </h1>
          <p className="text-sm text-gray-500">
            Admin Document Management
          </p>
        </div>

        <Link
          to="/admin"
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
        >
          ← Back to Admin Panel
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 md:px-8">

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800">
            Knowledge Base Documents
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Upload university PDF documents to provide information
            for the CampusWise AI chatbot.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-gray-800">
              Upload a PDF
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Select a university document to add it to the chatbot's knowledge base.
            </p>
          </div>

          <form onSubmit={handleUpload}>
            <div
              onClick={() => {
                if (!uploading) fileInputRef.current?.click()
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()

                if (uploading) return

                const file = event.dataTransfer.files?.[0]

                if (fileInputRef.current && file) {
                  const transfer = new DataTransfer()
                  transfer.items.add(file)
                  fileInputRef.current.files = transfer.files

                  handleFileChange({
                    target: fileInputRef.current,
                  })
                }
              }}
              className="cursor-pointer rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-8 text-center transition hover:border-blue-400 hover:bg-blue-50"
            >
              <div className="mb-3 text-4xl">📄</div>

              <p className="font-semibold text-gray-700">
                Click to browse or drag and drop a PDF
              </p>

              <p className="mt-2 text-xs text-gray-500">
                PDF files only · Maximum size: 20 MB
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
                disabled={uploading}
              />
            </div>

            {selectedFile && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-800">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileInputRef.current) {
                      fileInputRef.current.value = ''
                    }
                  }}
                  disabled={uploading}
                  className="text-sm font-medium text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="mt-5 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? 'Uploading and processing...' : 'Upload PDF'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-800">
                Uploaded Documents
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                Manage the PDFs currently available to the chatbot.
              </p>
            </div>

            <button
              onClick={() => {
                setLoading(true)
                fetchDocuments()
              }}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
            >
              ↻ Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-gray-500">
              Loading documents...
            </p>
          ) : documents.length === 0 ? (
            <div className="rounded-xl bg-gray-50 py-12 text-center">
              <div className="mb-3 text-4xl">📂</div>
              <p className="font-medium text-gray-700">
                No documents uploaded yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Upload a PDF to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500">
                    <th className="px-4 py-3 font-semibold">Document</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Chunks</th>
                    <th className="px-4 py-3 font-semibold">Uploaded</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {documents.map((document) => (
                    <tr
                      key={document.id}
                      className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-4 py-4 font-medium text-gray-800">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">📄</span>
                          <span className="max-w-xs break-words">
                            {document.title}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(document.status)}`}>
                          {document.status}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {document.chunk_count ?? '—'}
                      </td>

                      <td className="px-4 py-4 text-gray-500">
                        {formatDate(document.uploaded_at)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <button
                          onClick={() => handleDelete(document.id)}
                          disabled={deletingId === document.id}
                          className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === document.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="mt-5 text-xs leading-6 text-gray-500">
          Note: Uploaded PDFs are processed into text chunks and embeddings.
          Only successfully processed documents are used by the AI chatbot.
        </p>

      </main>
    </div>
  )
}

export default AdminDocuments
