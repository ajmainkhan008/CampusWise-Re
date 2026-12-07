import CampusWiseLogo from './CampusWiseLogo'
import ThemeToggle from './ThemeToggle'
import './CampusWiseLoginShell.css'

const iconPaths = {
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h3"/></>,
  bot: <><rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M2 12v4M22 12v4"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9 17h6"/></>,
  graduation: <><path d="m2 9 10-5 10 5-10 5-10-5Z"/><path d="M6 11v6c3 3 9 3 12 0v-6M22 9v8"/></>,
  briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13c6 4 12 4 18 0M12 13v3"/></>,
}

const decorations = [
  { name: 'calendar', className: 'calendar' },
  { name: 'bot', className: 'bot' },
  { name: 'graduation', className: 'graduation' },
  { name: 'briefcase', className: 'briefcase' },
]

function FloatingIcon({ name, className }) {
  return (
    <span className={`cw-login-tile cw-login-tile--${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {iconPaths[name]}
      </svg>
    </span>
  )
}

function AnimatedBackdrop() {
  return (
    <div className="cw-login-art" aria-hidden="true">
      <div className="cw-login-haze cw-login-haze--top" />
      <div className="cw-login-haze cw-login-haze--right" />
      <svg className="cw-login-top-waves" viewBox="0 0 1600 350" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cwTopA" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#7dbdff"/><stop offset=".48" stopColor="#c5d8ff"/><stop offset="1" stopColor="#eef6ff"/></linearGradient>
          <linearGradient id="cwTopB" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#afc9ff"/><stop offset="1" stopColor="#f0f7ff"/></linearGradient>
          <linearGradient id="cwBlueLine" x1="0" x2="1"><stop stopColor="#579bff"/><stop offset=".55" stopColor="#33bcff"/><stop offset="1" stopColor="#ceeaff"/></linearGradient>
          <linearGradient id="cwLower" x1="0" x2="1"><stop stopColor="#d3e8ff"/><stop offset=".5" stopColor="#e5f2ff"/><stop offset="1" stopColor="#a9d7ff"/></linearGradient>
          <linearGradient id="cwLineGlow" x1="0" x2="1"><stop stopColor="#0084fd"/><stop offset=".65" stopColor="#3dc7ff"/><stop offset="1" stopColor="#847dff"/></linearGradient>
          <filter id="cwGlow"><feGaussianBlur stdDeviation="4"/></filter>
        </defs>
        <path className="cw-login-wave-top-one" d="M0 0H760C560 48 465 125 265 135C135 143 55 178 0 221Z" fill="url(#cwTopA)" opacity=".9"/>
        <path className="cw-login-wave-top-two" d="M0 0H550C430 61 312 104 174 112C93 118 38 146 0 168Z" fill="url(#cwTopB)" opacity=".64"/>
        <path d="M0 218C110 135 230 119 338 117C458 113 540 48 740 -10" fill="none" stroke="url(#cwBlueLine)" strokeWidth="2" opacity=".72"/>
      </svg>
      <svg className="cw-login-bottom-waves" viewBox="0 0 1600 330" preserveAspectRatio="none">
        <path className="cw-login-wave-bottom-one" d="M0 300C290 206 531 181 730 205C984 235 1085 130 1600 100V330H0Z" fill="url(#cwLower)" opacity=".87"/>
        <path className="cw-login-wave-bottom-two" d="M0 325C360 260 556 294 795 270C1060 243 1290 285 1600 100V330H0Z" fill="#bddfff" opacity=".5"/>
        <path d="M725 330C970 223 1250 299 1600 100" fill="none" stroke="#91caff" strokeWidth="2" opacity=".8"/>
      </svg>
      <svg className="cw-login-orbit-lines" viewBox="0 0 1600 900" preserveAspectRatio="none">
        <path id="cwOrbit1" className="cw-login-orbit" d="M130 250C360 180 560 180 735 310S960 500 1100 460" stroke="url(#cwLineGlow)"/>
        <path id="cwOrbit2" className="cw-login-orbit cw-login-orbit-second" d="M140 730C375 850 675 790 840 640S1140 475 1480 425" stroke="url(#cwLineGlow)"/>
        <path className="cw-login-orbit-glow" d="M130 250C360 180 560 180 735 310S960 500 1100 460" stroke="#6acfff" filter="url(#cwGlow)"/>
        <path className="cw-login-orbit-glow" d="M140 730C375 850 675 790 840 640S1140 475 1480 425" stroke="#6acfff" filter="url(#cwGlow)"/>
        <circle r="5" fill="#fff" filter="url(#cwGlow)"><animateMotion dur="11s" repeatCount="indefinite" rotate="auto"><mpath href="#cwOrbit1"/></animateMotion></circle>
        <circle r="4" fill="#9df3ff"><animateMotion dur="11s" repeatCount="indefinite" rotate="auto"><mpath href="#cwOrbit1"/></animateMotion></circle>
        <circle r="6" fill="#fff" filter="url(#cwGlow)"><animateMotion dur="14s" repeatCount="indefinite" rotate="auto"><mpath href="#cwOrbit2"/></animateMotion></circle>
        <circle r="4" fill="#38c4ff"><animateMotion dur="14s" repeatCount="indefinite" rotate="auto"><mpath href="#cwOrbit2"/></animateMotion></circle>
      </svg>
      {decorations.map((item) => <FloatingIcon key={item.name} {...item} />)}
      <div className="cw-login-stars">
        {Array.from({ length: 11 }, (_, i) => <i key={i} style={{ '--n': i }} />)}
      </div>
    </div>
  )
}

export default function CampusWiseLoginShell({ children, title = 'Welcome Back', subtitle = 'Sign in to your account', onGuestLogin, guestDisabled = false }) {
  return (
    <div className="cw-login-scene">
      <AnimatedBackdrop />
      <div className="cw-login-theme"><ThemeToggle /></div>
      <main className="cw-login-content">
        <section className="cw-login-intro" aria-label="About CampusWise">
          <div className="cw-login-brand"><CampusWiseLogo size="lg" showTagline={false} /></div>
          <p className="cw-login-tagline">Your university, one step ahead.</p>
          <div className="cw-login-small-rule" />
          <h1>A Smarter <span>Campus Experience</span></h1>
          <p className="cw-login-description">Access your routine, explore internships, upcoming events and get instant help with AI.</p>
          <button type="button" className="cw-login-guest" onClick={onGuestLogin} disabled={guestDisabled} aria-label="Not a student? Guest Login">
            <span className="cw-login-guest-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></svg></span>
            <span className="cw-login-guest-copy"><small>Not a student?</small><strong>Guest Login</strong></span>
            <span className="cw-login-guest-arrow" aria-hidden="true">→</span>
          </button>
        </section>
        <section className="cw-login-panel" aria-label="Login form">
          <header className="cw-login-panel-header"><h2>{title}</h2><p>{subtitle}</p></header>
          <div className="cw-login-form-slot">{children}</div>
        </section>
      </main>
    </div>
  )
}
