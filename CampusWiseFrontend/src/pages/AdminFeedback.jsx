
import { useEffect, useState } from 'react'
import api from '../services/api'

function AdminFeedback() {
  const [feedback, setFeedback] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetchFeedback()
  }, [])

  const fetchFeedback = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/chatbot/chat/feedback/')
      setFeedback(response.data)
    } catch (err) {
      console.error('Failed to load feedback:', err)
      setError('Failed to load answer feedback.')
    } finally {
      setLoading(false)
    }
  }

  const averageRating = feedback.length
    ? (
        feedback.reduce((total, item) => total + item.rating, 0) /
        feedback.length
      ).toFixed(1)
    : '0.0'

  const positiveCount = feedback.filter(
    (item) => item.rating >= 4
  ).length

  const filteredFeedback = feedback.filter((item) => {
    if (filter === 'positive') return item.rating >= 4
    if (filter === 'neutral') return item.rating === 3
    if (filter === 'negative') return item.rating <= 2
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
      background: 'transparent',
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
      minWidth: 0,
    },
    answer: {
      fontSize: '13px',
      lineHeight: '1.7',
      opacity: 0.85,
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
      margin: '12px 0 18px',
    },
    meta: {
      display: 'flex',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '8px',
      fontSize: '12px',
      opacity: 0.7,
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
        <p>Loading feedback...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Answer Feedback</h1>
          <p style={styles.subtitle}>
            Review student ratings and chatbot answer quality.
          </p>
        </div>

        <button style={styles.button} onClick={fetchFeedback}>
          ↻ Refresh
        </button>
      </div>

      <div style={styles.stats}>
        <div style={styles.stat}>
          <p style={styles.statLabel}>Total Feedback</p>
          <h2 style={styles.statValue}>{feedback.length}</h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Average Rating</p>
          <h2 style={styles.statValue}>
            {averageRating} <span style={{ color: '#e9a23b' }}>★</span> / 5
          </h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Positive Feedback</p>
          <h2 style={styles.statValue}>{positiveCount}</h2>
        </div>

        <div style={styles.stat}>
          <p style={styles.statLabel}>Positive Rate</p>
          <h2 style={styles.statValue}>
            {feedback.length
              ? `${Math.round((positiveCount / feedback.length) * 100)}%`
              : '0%'}
          </h2>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Student Responses</h2>
            <p style={styles.subtitle}>
              {filteredFeedback.length} feedback entries
            </p>
          </div>

          <div style={styles.filters}>
            {[
              { value: 'all', label: 'All' },
              { value: 'positive', label: 'Positive' },
              { value: 'neutral', label: 'Neutral' },
              { value: 'negative', label: 'Negative' },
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
            <button style={styles.button} onClick={fetchFeedback}>
              Try Again
            </button>
          </div>
        ) : filteredFeedback.length === 0 ? (
          <div style={styles.empty}>
            <h3>No feedback found</h3>
            <p>
              {feedback.length === 0
                ? 'Student feedback will appear here when submitted.'
                : 'No feedback matches this filter.'}
            </p>
          </div>
        ) : (
          <div style={styles.list}>
            {filteredFeedback.map((item) => (
              <div key={item.id} style={styles.card}>
                <div style={{ fontSize: '20px', letterSpacing: '2px' }}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <span
                      key={index}
                      style={{
                        color: index < item.rating ? '#e9a23b' : 'currentColor',
                        opacity: index < item.rating ? 1 : 0.25,
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>

                <p style={{
                  fontSize: '12px',
                  fontWeight: '600',
                  color: item.rating >= 4
                    ? '#22c55e'
                    : item.rating === 3
                      ? '#e9a23b'
                      : '#ef4444',
                }}>
                  {item.rating >= 4
                    ? 'Positive feedback'
                    : item.rating === 3
                      ? 'Neutral feedback'
                      : 'Negative feedback'}
                </p>

                <p style={styles.answer}>
                  {item.answer || 'No answer content available.'}
                </p>

                <div style={{
                  borderTop: '1px solid currentColor',
                  paddingTop: '12px',
                }}>
                  <div style={styles.meta}>
                    <span>
                      <strong>User:</strong> {item.user || 'Guest'}
                    </span>

                    <span>
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminFeedback
