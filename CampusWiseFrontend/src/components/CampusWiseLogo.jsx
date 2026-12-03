const segments = [
  { fill: '#F05454', stroke: '#D94343' },
  { fill: '#F59E0B', stroke: '#D97706' },
  { fill: '#8B7AE8', stroke: '#715FD4' },
  { fill: '#58B37C', stroke: '#439664' },
  { fill: '#55B6E8', stroke: '#3C9ED1' },
]

const sizes = {
  sm: { icon: 34, wordmark: 17, tagline: 7, gap: 'gap-2' },
  md: { icon: 48, wordmark: 23, tagline: 8, gap: 'gap-2.5' },
  lg: { icon: 64, wordmark: 30, tagline: 9, gap: 'gap-3' },
}

function CampusWiseLogo({ size = 'md', showTagline = true }) {
  const dimensions = sizes[size] || sizes.md

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap ${dimensions.gap}`}
      role="img"
      aria-label="CampusWise"
    >
      <svg
        aria-hidden="true"
        width={dimensions.icon}
        height={dimensions.icon}
        viewBox="0 0 100 100"
        fill="none"
      >
        {segments.map((segment, index) => (
          <path
            key={segment.fill}
            d="M50 4 68 27 58 24 50 16 42 24 32 27Z"
            transform={`rotate(${index * 72} 50 50)`}
            fill={segment.fill}
            stroke={segment.stroke}
            strokeLinejoin="round"
            strokeWidth="2"
          />
        ))}
      </svg>

      <span className="flex flex-col">
        <span
          className="font-semibold leading-none"
          style={{
            color: '#7C72D8',
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: dimensions.wordmark,
          }}
        >
          CampusWise
        </span>
        {showTagline && (
          <span
            className="mt-1 font-semibold leading-none tracking-[0.12em]"
            style={{ color: '#867CD9', fontSize: dimensions.tagline }}
          >
            - YOUR ALL IN ONE CAMPUS-HUB -
          </span>
        )}
      </span>
    </span>
  )
}

export default CampusWiseLogo
