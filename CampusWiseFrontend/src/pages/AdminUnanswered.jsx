
import { useEffect, useState } from 'react'
import api from '../services/api'

function AdminUnanswered() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [updatingId, setUpdatingId] = useState(null)

  useEffect(() => {
    fetchQuestions()
  }, [])

  const fetchQuestions = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/chatbot/chat/unanswered/')
      setQuestions(response.data)
    } catch (err) {
      console.error('Failed to load unanswered questions:', err)
      setError('Failed to load unanswered questions.')
    } finally {
      setLoading(false)
    }
  }

  const toggleResolved = async (question) => {
    try {
      setUpdatingId(question.id)

      await api.patch('/chatbot/chat/unanswered/', {
        question_id: question.id,
        is_resolved: !question.is_resolved,
      })

      setQuestions((previous) =>
        previous.map((item) =>
          item.id === question.id
            ? { ...item, is_resolved: !item.is_resolved }
            : item
        )
      )
    } catch (err) {
      console.error('Failed to update question:', err)
      alert('Failed to update question status.')
    } finally {
      setUpdatingId(null)
    }
  }

  const unresolvedCount = questions.filter(
    (question) => !question.is_resolved
  ).length

  const resolvedCount = questions.length - unresolvedCount

  const filteredQuestions = questions.filter((question) => {
    if (filter === 'unresolved') return !question.is_resolved
    if (filter === 'resolved') return question.is_resolved
    return true
  })

  const styles = {
    page: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '25px',
      color: 'inherit',
    },
    header: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '15px',
      marginBottom: '25px',
    },
    title: {
      fontSize: '26px',
      fontWeight: '700',
      margin: '0 0 6px',
      color: 'inherit',
    },
    subtitle: {
      fontSize: '14px',
      opacity: 0.7,
      margin: 0,
    },
    button: {
      padding: '9px 15px',
      border: '1px solid currentColor',
      borderRadius: '7px',
      background: 'transparent',
      color: 'inherit',
      cursor: 'pointer',
      fontSize: '13px',
    },
    stats: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: '15px',
      marginBottom: '25px',
    },
    stat: {
      border: '1px solid currentColor',
      borderRadius: '9px',
      padding: '17px',
    },
    statLabel: {
      fontSize: '13px',
      opacity: 0.7,
      margin: '0 0 10px',
    },
    statValue: {
      fontSize: '25px',
      fontWeight: '700',
      margin: 0,
      color: 'inherit',
    },
    section: {
      border: '1px solid currentColor',
      borderRadius: '9px',
      overflow: 'hidden',
    },
    sectionHeader: {
      padding: '17px 20px',
      borderBottom: '1px solid currentColor',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '12px',
    },
    sectionTitle: {
      fontSize: '16px',
      fontWeight: '700',
      margin: '0 0 5px',
      color: 'inherit',
    },
    filters: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '7px',
    },
    filterButton: {
      padding: '7px 12px',
      border: '1px solid currentColor',
      borderRadius: '6px',
      background: 'transparent',
      color: 'inherit',
      fontSize: '12px',
      cursor: 'pointer',
    },
    list: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: '13px',
      padding: '17px',
    },
    card: {
      border: '1px solid currentColor',
      borderRadius: '8px',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    },
    question: {
      fontSize: '15px',
      lineHeight: '1.6',
      fontWeight: '650',
      margin: '13px 0',
      overflowWrap: 'anywhere',
    },
    reason: {
      fontSize: '13px',
      lineHeight: '1.6',
      opacity: 0.75,
      marginBottom: '15px',
      overflowWrap: 'anywhere',
    },
    meta: {
      fontSize: '12px',
      lineHeight: '1.8',
      opacity: 0.7,
      marginTop: 'auto',
    },
    empty: {
      padding: '40px 20px',
      textAlign: 'center',
      opacity: 0.7,
    },
    error: {
      padding: '20px',
      color: '#ef4444',
    },
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <p>Loading unanswered questions...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Unanswered Questions</h1>
          <p style={styles.subtitle}>
            Review questions the chatbot could not answer.
          </p>
        </div>

        <button style={styles.button} onClick={fetchQuestions}>
          ↻ Refresh
        </button>
      </div>

      <div style={styles.stats}>
        <div style={styles.stat}>
          <p style={styles.statLabel}>Total Questions</p>
          <h2 style={styles.statValue}>{questions.length}</h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Awaiting Review</p>
          <h2 style={{ ...styles.statValue, color: '#e9a23b' }}>
            {unresolvedCount}
          </h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Resolved</p>
          <h2 style={{ ...styles.statValue, color: '#22c55e' }}>
            {resolvedCount}
          </h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Resolution Rate</p>
          <h2 style={styles.statValue}>
            {questions.length
              ? `${Math.round((resolvedCount / questions.length) * 100)}%`
              : '0%'}
          </h2>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Question Log</h2>
            <p style={styles.subtitle}>
              {filteredQuestions.length} questions displayed
            </p>
          </div>

          <div style={styles.filters}>
            {[
              { value: 'all', label: 'All' },
              { value: 'unresolved', label: 'Unresolved' },
              { value: 'resolved', label: 'Resolved' },
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => setFilter(item.value)}
                style={{
                  ...styles.filterButton,
                  fontWeight: filter === item.value ? '700' : '400',
                  outline: filter === item.value ? '1px solid currentColor' : 'none',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div style={styles.error}>
            {error}
            <button style={styles.button} onClick={fetchQuestions}>
              Try Again
            </button>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div style={styles.empty}>
            <h3>No questions found</h3>
            <p>
              {questions.length === 0
                ? 'Unanswered questions will appear here.'
                : 'No questions match this filter.'}
            </p>
          </div>
        ) : (
          <div style={styles.list}>
            {filteredQuestions.map((question) => (
              <div key={question.id} style={styles.card}>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: '700',
                    color: question.is_resolved ? '#22c55e' : '#e9a23b',
                  }}
                >
                  {question.is_resolved
                    ? '✓ Resolved'
                    : '● Awaiting review'}
                </span>

                <h3 style={styles.question}>
                  {question.question}
                </h3>

                <div style={styles.reason}>
                  <strong>Reason:</strong>
                  <p style={{ margin: '5px 0 0' }}>
                    {question.reason || 'No reason provided.'}
                  </p>
                </div>

                <div style={styles.meta}>
                  <div>
                    <strong>User:</strong> {question.user || 'Guest'}
                  </div>
                  <div>
                    <strong>Submitted:</strong>{' '}
                    {new Date(question.created_at).toLocaleString()}
                  </div>
                </div>

                <div style={{
                  borderTop: '1px solid currentColor',
                  paddingTop: '13px',
                  marginTop: '13px',
                }}>
                  <button
                    onClick={() => toggleResolved(question)}
                    disabled={updatingId === question.id}
                    style={{
                      ...styles.button,
                      width: '100%',
                      opacity: updatingId === question.id ? 0.5 : 1,
                      cursor: updatingId === question.id
                        ? 'not-allowed'
                        : 'pointer',
                    }}
                  >
                    {updatingId === question.id
                      ? 'Updating...'
                      : question.is_resolved
                        ? 'Reopen Question'
                        : '✓ Mark as Resolved'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminUnanswered
