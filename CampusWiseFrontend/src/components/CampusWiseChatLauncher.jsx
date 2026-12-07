import { Link } from 'react-router-dom'
import './CampusWiseChatLauncher.css'

/** A compact, animated shortcut to the existing Campus AI page. */
export default function CampusWiseChatLauncher() {
  return (
    <div className="cw-chat-launcher fixed bottom-6 right-5 z-[70] sm:bottom-8 sm:right-8">
      <span className="cw-chat-launcher__hint" aria-hidden="true">Ask Campus AI <span>✦</span></span>
      <Link
        to="/chatbot"
        aria-label="Open Campus AI chatbot"
        title="Chat with Campus AI"
        className="cw-chat-launcher__button relative flex h-[62px] w-[62px] items-center justify-center rounded-full bg-gradient-to-br from-[#1179ed] to-[#064caf] text-white shadow-[0_9px_26px_rgba(4,84,191,.35)] ring-4 ring-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:ring-slate-800"
      >
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5c-1 0-2-.2-2.9-.6L4 20l1.7-4.7A7.5 7.5 0 1 1 20 11.5Z" />
          <path d="M8.7 12h.01M12 12h.01M15.3 12h.01" strokeWidth="2.8" />
        </svg>
        <span className="cw-chat-launcher__status absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-[3px] border-white bg-[#39cf8a] dark:border-slate-800" />
      </Link>
    </div>
  )
}
