
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'
import { routineData, sections, labSections, days } from '../routine/RoutineData'

function Chatbot({ guestMode = false }) {
  const navigate = useNavigate()

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const mediaRecorderRef = useRef(null)
  const audioStreamRef = useRef(null)
  const audioChunksRef = useRef([])
  const audioUrlsRef = useRef(new Set())

  const speechAudioRef = useRef(null)
  const speechUrlRef = useRef(null)
  const voiceEnabledRef = useRef(false)
  const studentProfileRef = useRef(null)
  const studentProfileRequestRef = useRef(null)
  const routineSessionRef = useRef({ batch: '', section: '', lab: '' })
  const routinePendingRef = useRef(false)
  const routinePendingRequestRef = useRef(null)
  const replyLanguageRef = useRef('en')

  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')

  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState(null)
  const [assistantStatus, setAssistantStatus] = useState('idle')

  // FR-60: Answer feedback
  const [ratingLoading, setRatingLoading] = useState({})

  // FR-63: Student chat history
  const [conversationId, setConversationId] = useState(null)
  const [chatHistory, setChatHistory] = useState([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [deletingConversationId, setDeletingConversationId] = useState(null)

  const suggestions = guestMode
    ? [
        'Tell me about DIU Software Engineering.',
        'What facilities are available for Software Engineering students?',
        'What programming languages are useful for this department?',
        'What career opportunities are available for Software Engineering graduates?',
      ]
    : [
        'What facilities are available at DIU?',
        'Tell me about available internships.',
        'How can I access university services?',
        'What should I know as a DIU student?',
      ]

  // Load chat history for logged-in students only.
  const refreshChatHistory = async () => {
    if (guestMode) return

    try {
      const response = await api.get('/chatbot/chat/history/')
      setChatHistory(Array.isArray(response.data) ? response.data : [])
    } catch (err) {
      console.error('CHAT HISTORY LOAD ERROR:', err)
    }
  }

  useEffect(() => {
    if (!guestMode) {
      refreshChatHistory()
    }
  }, [guestMode])

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled
  }, [voiceEnabled])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages, loading])

  useEffect(() => {
    const speechAudio = speechAudioRef.current
    const audioUrls = audioUrlsRef.current

    return () => {
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop()
      }

      audioStreamRef.current?.getTracks().forEach((track) => {
        track.stop()
      })

      if (speechAudio) {
        speechAudio.pause()
        speechAudio.src = ''
      }

      audioUrls.forEach((url) => {
        URL.revokeObjectURL(url)
      })

      if (speechUrlRef.current) {
        URL.revokeObjectURL(speechUrlRef.current)
      }
    }
  }, [])

  const getConversationHistory = () => {
    return messages
      .map((message) => ({
        role: message.role,
        content: message.content || message.contextContent || '',
      }))
      .filter((message) => message.content.trim())
      .slice(-10)
  }

  // Detect Bengali and Banglish messages.
  const getReplyLanguage = (text) => {
    if (/[\u0980-\u09FF]/.test(text)) return 'bn'

    if (routinePendingRef.current && /^[\s0-9A-Za-z,._-]+$/.test(text.trim())) {
      return replyLanguageRef.current
    }

    const banglishWords = text.toLowerCase().match(
      /\b(ami|amar|amr|amake|amader|tumi|tomar|aj|ajke|ajker|aaj|aajke|aajker|kal|kalke|agami|agamikal|kobe|koyta|koita|koto|ki|ache|ase|hobe|hoy|dekhao|dekhaw|bolo|bolen|chai|chao|dao|den|kon|shomoy|somoy|porbo|pabo|jabo|nai|nei|keno|kemon|kothay|theke|jonno|lagbe|parbo|class|routine|shonibar|shanibar|robibar|r obibar|shombar|sombar|mongolbar|budhbar|brihoshpotibar|brihospotibar|shukrobar|shukrabar)\b/g
    ) || []

    const uniqueWords = new Set(banglishWords)

    const hasStrongBanglishPhrase =
      /\b(amar|amr|ami|aj|ajke|ajker|aaj|aajke|aajker|kal|kalke|agami|kobe|koyta|koto|ache|ase|hobe|dekhao|dekhaw|bolo|chai|kon|shomoy|somoy|pabo|jabo|shonibar|shanibar|robibar|shombar|sombar|mongolbar|budhbar|brihoshpotibar|brihospotibar|shukrobar|shukrabar)\b/i.test(text)

    return uniqueWords.size >= 2 || hasStrongBanglishPhrase ? 'bn' : 'en'
  }

  const getLanguageInstruction = (text) => {
    const language = getReplyLanguage(text)

    return language === 'bn'
      ? 'Language instruction: Reply entirely in natural Bengali using Bengali script (বাংলা). This includes Banglish input. Keep course codes, room numbers, batch numbers, and lab-group codes unchanged. Do not answer in Banglish or English, except for necessary technical names.'
      : 'Language instruction: Reply in clear, simple English.'
  }

  // Translate routine responses while preserving Markdown formatting.
  const localizeRoutineAnswer = (answer, language) => {
    if (language !== 'bn') return answer

    const noClassesMatch = answer.match(
      /^There are no scheduled classes for \*\*(.+?)\*\* on \*\*(.+?)\*\*(?: \(Lab group (.+?)\))?, according to the uploaded routine\.$/
    )

    if (noClassesMatch) {
      const [, section, originalDate, lab] = noClassesMatch

      const dateTranslations = [
        [' (tomorrow)', ' (আগামীকাল)'],
        [' (today)', ' (আজ)'],
        ['Saturday', 'শনিবার'],
        ['Sunday', 'রবিবার'],
        ['Monday', 'সোমবার'],
        ['Tuesday', 'মঙ্গলবার'],
        ['Wednesday', 'বুধবার'],
        ['Thursday', 'বৃহস্পতিবার'],
        ['Friday', 'শুক্রবার'],
      ]

      const bengaliDate = dateTranslations.reduce(
        (value, [from, to]) => value.split(from).join(to),
        originalDate
      )

      const labText = lab
        ? ` (ল্যাব গ্রুপ ${lab})`
        : ''

      return `**${section}**-এর জন্য **${bengaliDate}**${labText} কোনো ক্লাস নির্ধারিত নেই, আপলোড করা রুটিন অনুযায়ী।`
    }

    const replacements = [
      [
        'Personal class routines are available to logged-in CampusWise students. Please log in to check your class schedule.',
        'ব্যক্তিগত ক্লাস রুটিন শুধুমাত্র CampusWise-এ লগ-ইন করা শিক্ষার্থীদের জন্য উপলভ্য। আপনার ক্লাসের সময়সূচি দেখতে অনুগ্রহ করে লগ-ইন করুন।',
      ],
      [
        "I can help you check your class routine. I couldn't find ",
        'আমি আপনার ক্লাস রুটিন দেখাতে পারি। আপনার প্রোফাইলে ',
      ],
      [' in your profile.', ' পাওয়া যায়নি।'],
      [
        'Please tell me your batch and section in this chat (for example: **Batch ',
        'অনুগ্রহ করে এই চ্যাটে আপনার ব্যাচ ও সেকশন জানান (উদাহরণ: **Batch ',
      ],
      [
        "**). You do not need to update your profile. I'll use the details for this conversation only.",
        '**). প্রোফাইল আপডেট করার প্রয়োজন নেই। আমি শুধু এই কথোপকথনের জন্য তথ্যগুলো ব্যবহার করব।',
      ],
      ["I couldn't find **", 'আপনার দেওয়া **'],
      [
        '** in the uploaded routine. Please check the batch and section and send them again. You do not need to change your profile.',
        '** ব্যাচ ও সেকশন আপলোড করা রুটিনে পাওয়া যায়নি। অনুগ্রহ করে তথ্যগুলো যাচাই করে আবার পাঠান। প্রোফাইল পরিবর্তন করার প্রয়োজন নেই।',
      ],
      ['For **', ''],
      [', the available lab groups are: **', ' সেকশনের জন্য পাওয়া ল্যাব গ্রুপগুলো হলো: **'],
      [
        '**. Please tell me your correct lab group so I can include the right lab classes.',
        '**। সঠিক ল্যাব ক্লাসগুলো দেখানোর জন্য আপনার ল্যাব গ্রুপটি জানান।',
      ],
      ['Theory classes for **', '** সেকশনের থিওরি ক্লাস'],
      [' on **', ' — **'],
      ['No theory classes are scheduled.', 'কোনো থিওরি ক্লাস নির্ধারিত নেই।'],
      [
        'There are also lab classes in the routine, but I need your lab group to identify the correct ones. Your available lab groups are: **',
        'রুটিনে ল্যাব ক্লাসও রয়েছে, তবে সঠিক ক্লাসগুলো দেখাতে আপনার ল্যাব গ্রুপ জানা প্রয়োজন। আপনার জন্য পাওয়া ল্যাব গ্রুপগুলো হলো: **',
      ],
      [
        '**. Which lab group are you in? You can reply with just the group name, such as **',
        '**। আপনি কোন ল্যাব গ্রুপে আছেন? শুধু গ্রুপের নাম লিখে উত্তর দিতে পারেন, যেমন **',
      ],
      ['Weekly routine', 'সাপ্তাহিক রুটিন'],
      ['Here is the weekly routine for **', 'এখানে ** সেকশনের সাপ্তাহিক রুটিন দেওয়া হলো'],
      ['Here is your class routine for **', 'এখানে আপনার ** সেকশনের ক্লাস রুটিন দেওয়া হলো'],
      ['according to the uploaded routine.', 'আপলোড করা রুটিন অনুযায়ী।'],
      [' (tomorrow)', ' (আগামীকাল)'],
      [' (today)', ' (আজ)'],
      [' (Lab group **', ' (ল্যাব গ্রুপ **'],
      ['**):', '**):'],
      [' (Theory)', ' (থিওরি)'],
      [' (Lab)', ' (ল্যাব)'],
      ['Room **', 'রুম **'],
      [', Faculty **', ', শিক্ষক **'],
      ['**Currently ongoing:**', '**এখন চলমান ক্লাস:**'],
      ['**Next class:**', '**পরবর্তী ক্লাস:**'],
      ['You have no more classes scheduled for today.', 'আজকের জন্য আপনার আর কোনো ক্লাস নির্ধারিত নেই।'],
      [' in Room ', ' রুমে '],
      [' to ', ' থেকে '],
      [' at ', ' শুরু হবে '],
      ['Saturday', 'শনিবার'],
      ['Sunday', 'রবিবার'],
      ['Monday', 'সোমবার'],
      ['Tuesday', 'মঙ্গলবার'],
      ['Wednesday', 'বুধবার'],
      ['Thursday', 'বৃহস্পতিবার'],
      ['Friday', 'শুক্রবার'],
      ['AM', 'সকাল'],
      ['PM', 'বিকাল'],
    ]

    return replacements.reduce(
      (value, [from, to]) => value.split(from).join(to),
      answer
    )
  }

  const getStudentProfile = async () => {
    if (guestMode) return null
    if (studentProfileRef.current) return studentProfileRef.current

    if (!studentProfileRequestRef.current) {
      studentProfileRequestRef.current = api
        .get('/auth/me/')
        .then((response) => {
          studentProfileRef.current = response.data || null
          return studentProfileRef.current
        })
        .catch((err) => {
          console.error('ROUTINE PROFILE LOAD ERROR:', err)
          return null
        })
        .finally(() => {
          studentProfileRequestRef.current = null
        })
    }

    return studentProfileRequestRef.current
  }

  const getDhakaDateInfo = (offsetDays = 0) => {
    const now = new Date()

    const dhakaDateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)

    const values = Object.fromEntries(
      dhakaDateParts.map((part) => [part.type, part.value])
    )

    const targetDate = new Date(Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day) + offsetDays
    ))

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).formatToParts(targetDate)

    return Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    )
  }

  const normalizeRoutineDay = (value) => {
    const day = String(value || '').trim().toLowerCase()

    const dayAliases = {
      saturday: 'Saturday',
      sat: 'Saturday',
      sunday: 'Sunday',
      sun: 'Sunday',
      monday: 'Monday',
      mon: 'Monday',
      tuesday: 'Tuesday',
      tue: 'Tuesday',
      tues: 'Tuesday',
      wednesday: 'Wednesday',
      wed: 'Wednesday',
      thursday: 'Thursday',
      thu: 'Thursday',
      thur: 'Thursday',
      thurs: 'Thursday',
      friday: 'Friday',
      fri: 'Friday',
    }

    return dayAliases[day] || String(value || '').trim()
  }

  const getDhakaCurrentMinutes = () => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date())

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))

    return Number(values.hour) * 60 + Number(values.minute)
  }

  const formatRoutineTime = (time) => {
    const [hours, minutes] = time.split(':').map(Number)
    const period = hours >= 12 ? 'PM' : 'AM'
    const hour = hours % 12 || 12

    return `${hour}:${String(minutes).padStart(2, '0')} ${period}`
  }

  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const getRoutineAnswer = async (messageText) => {
    const text = messageText.trim()
    const lowerText = text.toLowerCase()

    const routineIntent =
      /\b(routine|timetable|class(?:es)?|lecture|lab|next class|weekly)\b|রুটিন|ক্লাস|ল্যাব/i.test(text) ||
      /\b(ajker|aajker|kalke|klker|kalker|agamikal|agami kal|today|tomorrow)\b/i.test(text)

    const isPendingRoutineReply =
      routinePendingRef.current &&
      (
        /^(?:lab(?:\s*group)?\s*)?[A-Z]{1,3}\d{1,2}$/i.test(text.trim()) ||
        /\bbatch\s*[:#-]?\s*[A-Z0-9]{1,4}\b/i.test(text) ||
        /\bsection\s*[:#-]?\s*[A-Z]{1,4}\b/i.test(text) ||
        /\b\d{2,3}\s*[-–]\s*[A-Z]{1,4}\b/i.test(text) ||
        /\b\d{2,3}\s+[A-Z]{1,3}\d{1,2}\b/i.test(text)
      )

    const asksAboutOtherFeatures =
      /\b(events?|internships?|internship opportunities|announcements?)\b/i.test(text)

    if (!routineIntent || asksAboutOtherFeatures) {
      if (!isPendingRoutineReply) {
        return null
      }
    }

    if (guestMode) {
      routinePendingRef.current = false
      routinePendingRequestRef.current = null

      return localizeRoutineAnswer(
        'Personal class routines are available to logged-in CampusWise students. Please log in to check your class schedule.',
        getReplyLanguage(text)
      )
    }

    const profile = await getStudentProfile()
    const session = routineSessionRef.current

    const combinedSectionMatch = text.match(/\b(\d{2,3}|[A-Z]{1,3})\s*[-–]\s*([A-Z]{1,4})\b/i)
    const batchMatch = text.match(/\bbatch\s*[:#-]?\s*([A-Z0-9]{1,4})\b/i)
    const sectionMatch = text.match(/\bsection\s*[:#-]?\s*([A-Z]{1,4})\b/i)
    const labPhraseMatch = text.match(/\blab(?:\s*group)?\s*[:#-]?\s*([A-Z]{1,4}\d{1,2})\b/i)
    const compactBatchLabMatch = text.match(/\b(\d{2,3})\s+([A-Z]{1,3}\d{1,2})\b/i)

    let batch = batchMatch?.[1] || combinedSectionMatch?.[1] || compactBatchLabMatch?.[1] || session.batch || profile?.batch || ''
    let section = sectionMatch?.[1] || combinedSectionMatch?.[2] || session.section || profile?.section || ''
    let lab = labPhraseMatch?.[1] || compactBatchLabMatch?.[2] || session.lab || profile?.lab_section || ''

    batch = String(batch || '').trim()
    section = String(section || '').trim().toUpperCase()

    const profileCombinedMatch = String(profile?.section || '').match(/^(\d{2,3}|[A-Z]{1,3})\s*[-–]\s*([A-Z]{1,4})$/i)

    if (!batch && profileCombinedMatch) {
      batch = profileCombinedMatch[1]
    }

    if (profileCombinedMatch && !sectionMatch && !combinedSectionMatch && !session.section) {
      section = profileCombinedMatch[2].toUpperCase()
    }

    if (!section && batch && lab) {
      const matchingSections = sections.filter((item) =>
        item.toUpperCase().startsWith(`${batch}-`) &&
        (labSections[item] || []).some((group) => group.toUpperCase() === lab.toUpperCase())
      )

      if (matchingSections.length === 1) {
        section = matchingSections[0].slice(String(batch).length + 1)
      }
    }

    if (batchMatch || combinedSectionMatch || compactBatchLabMatch) {
      session.batch = batch
    }

    if (sectionMatch || combinedSectionMatch || profileCombinedMatch || compactBatchLabMatch) {
      session.section = section
    }

    if (labPhraseMatch || compactBatchLabMatch) {
      session.lab = lab.toUpperCase()
    }

    if (!batch || !section) {
      routinePendingRef.current = true

      const missing = [
        !batch ? 'your batch' : '',
        !section ? 'your section' : '',
      ].filter(Boolean).join(' and ')

      return `I can help you check your class routine. I couldn't find ${missing} in your profile.\n\nPlease tell me your batch and section in this chat (for example: **Batch 42, Section B**). You do not need to update your profile. I'll use the details for this conversation only.`
    }

    const selectedSection = sections.find(
      (item) => item.toUpperCase() === `${batch}-${section}`.toUpperCase()
    ) || sections.find(
      (item) => item.toUpperCase() === section.toUpperCase() && item.startsWith(`${batch}-`)
    )

    if (!selectedSection) {
      routinePendingRef.current = true

      return `I couldn't find **Batch ${batch}, Section ${section}** in the uploaded routine. Please check the batch and section and send them again. You do not need to change your profile.`
    }

    const availableLabs = labSections[selectedSection] || []

    const mentionedLab = availableLabs.find((group) =>
      new RegExp(`\\b${escapeRegExp(group)}\\b`, 'i').test(text)
    )

    if (mentionedLab) {
      lab = mentionedLab
    }

    lab = String(lab || '').toUpperCase()

    if (lab && !availableLabs.some((group) => group.toUpperCase() === lab)) {
      routinePendingRef.current = true

      return `For **${selectedSection}**, the available lab groups are: **${availableLabs.join(', ') || 'none listed'}**. Please tell me your correct lab group so I can include the right lab classes.`
    }

    if (lab) {
      session.lab = lab
    }

    session.batch = batch
    session.section = section

    const weekdayAliases = [
      {
        day: 'Saturday',
        aliases: ['saturday', 'শনিবার', 'শনি বার', 'shonibar', 'shanibar', 'shonibaar'],
      },
      {
        day: 'Sunday',
        aliases: ['sunday', 'রবিবার', 'রবি বার', 'robibar', 'r obibar'],
      },
      {
        day: 'Monday',
        aliases: ['monday', 'সোমবার', 'সোম বার', 'shombar', 'sombar', 'shombaar', 'sombar'],
      },
      {
        day: 'Tuesday',
        aliases: ['tuesday', 'মঙ্গলবার', 'মঙ্গল বার', 'mongolbar', 'mongolbaar', 'mongolbaar'],
      },
      {
        day: 'Wednesday',
        aliases: ['wednesday', 'বুধবার', 'বুধ বার', 'budhbar', 'budhbaar'],
      },
      {
        day: 'Thursday',
        aliases: [
          'thursday',
          'বৃহস্পতিবার',
          'বৃহস্পতি বার',
          'brihoshpotibar',
          'brihospotibar',
          'brihospotibar',
          'brihoshpotibaar',
          'brihospotibaar',
        ],
      },
      {
        day: 'Friday',
        aliases: ['friday', 'শুক্রবার', 'শুক্র বার', 'shukrobar', 'shukrabar', 'shukrobaar'],
      },
    ]

    const explicitWeekday = weekdayAliases.find(({ aliases }) =>
      aliases.some((alias) => {
        const isBengali = /[\u0980-\u09FF]/.test(alias)

        if (isBengali) {
          return lowerText.includes(alias.toLowerCase())
        }

        return new RegExp(
          `(^|[^a-z])${escapeRegExp(alias)}([^a-z]|$)`,
          'i'
        ).test(lowerText)
      })
    )?.day || null

    const explicitWeekly =
      /\b(weekly|full week|whole week|all days|entire routine|whole routine)\b|সাপ্তাহিক|পুরো সপ্তাহ|সারা সপ্তাহ|সব দিনের রুটিন|পুরো রুটিন/i.test(lowerText)

    const explicitTomorrow =
      /\b(tomorrow|agamikal|agami kal|kalke|kal|klker|kalker|kal er)\b|আগামীকাল|আগামী কাল|কালকে/i.test(lowerText)

    const explicitToday =
      /\b(today|aj|ajke|ajker|aaj|aajke|aajker)\b|আজকে|আজকের|আজ/i.test(lowerText)

    const pendingRequest = routinePendingRequestRef.current

    const usePendingRequest = Boolean(
      routinePendingRef.current &&
      pendingRequest &&
      !explicitWeekly &&
      !explicitTomorrow &&
      !explicitToday &&
      !explicitWeekday
    )

    const asksWeekly = explicitWeekly || Boolean(usePendingRequest && pendingRequest.asksWeekly)
    const tomorrow = explicitTomorrow || Boolean(usePendingRequest && pendingRequest.tomorrow)

    const requestedWeekday = explicitWeekday || (
      usePendingRequest ? pendingRequest.requestedWeekday : null
    )

    const dateInfo = getDhakaDateInfo(tomorrow ? 1 : 0)

    const targetDay = usePendingRequest
      ? pendingRequest.targetDay
      : requestedWeekday || dateInfo.weekday

    const currentMinutes = getDhakaCurrentMinutes()

    const normalizedRoutineData = routineData.map((course) => ({
      ...course,
      day: normalizeRoutineDay(course.day),
    }))

    const studentRoutine = normalizedRoutineData
      .filter((course) => course.section === selectedSection)
      .filter((course) => course.type === 'Theory' || (
        lab && course.labSection?.toUpperCase() === lab
      ))
      .sort((a, b) =>
        days.indexOf(a.day) - days.indexOf(b.day) ||
        a.startTime.localeCompare(b.startTime)
      )

    const allLabClassesForSection = normalizedRoutineData.filter(
      (course) =>
        course.section === selectedSection &&
        course.type === 'Lab'
    )

    const relevantLabClasses = allLabClassesForSection.filter((course) =>
      asksWeekly || course.day === targetDay
    )

    if (!lab && relevantLabClasses.length > 0) {
      const theoryClasses = studentRoutine.filter((course) =>
        asksWeekly || course.day === targetDay
      )

      const heading = asksWeekly
        ? `Theory classes for **${selectedSection}**`
        : `Theory classes for **${selectedSection}** on **${targetDay}**`

      const schedule = theoryClasses.length
        ? theoryClasses.map((course) =>
            `- **${course.courseCode}** (${course.type}) — ${formatRoutineTime(course.startTime)} to ${formatRoutineTime(course.endTime)}, Room **${course.room}**, Faculty **${course.faculty}**`
          ).join('\n')
        : 'No theory classes are scheduled.'

      routinePendingRef.current = true

      routinePendingRequestRef.current = {
        asksWeekly,
        targetDay,
        tomorrow,
        requestedWeekday,
      }

      return `${heading}\n\n${schedule}\n\nThere are also lab classes in the routine, but I need your lab group to identify the correct ones. Your available lab groups are: **${availableLabs.join(', ')}**. Which lab group are you in? You can reply with just the group name, such as **${availableLabs[0] || 'I1'}**.`
    }

    const schedule = asksWeekly
      ? studentRoutine
      : studentRoutine.filter((course) => course.day === targetDay)

    routinePendingRef.current = false
    routinePendingRequestRef.current = null

    const dateLabel = asksWeekly
      ? 'Weekly routine'
      : `${targetDay}${tomorrow ? ' (tomorrow)' : requestedWeekday ? '' : ' (today)'}`

    if (!schedule.length) {
      return `There are no scheduled classes for **${selectedSection}** on **${dateLabel}**${lab ? ` (Lab group ${lab})` : ''}, according to the uploaded routine.`
    }

    if (asksWeekly) {
      const grouped = days.map((day) => ({
        day,
        classes: schedule.filter((course) => course.day === day),
      })).filter((group) => group.classes.length)

      return `Here is the weekly routine for **${selectedSection}**${lab ? `, Lab group **${lab}**` : ''}:\n\n${grouped.map((group) =>
        `**${group.day}**\n${group.classes.map((course) =>
          `- **${course.courseCode}** (${course.type}) — ${formatRoutineTime(course.startTime)} to ${formatRoutineTime(course.endTime)}, Room **${course.room}**, Faculty **${course.faculty}**`
        ).join('\n')}`
      ).join('\n\n')}`
    }

    const now = currentMinutes

    const currentClass = schedule.find((course) => {
      const [startHour, startMinute] = course.startTime.split(':').map(Number)
      const [endHour, endMinute] = course.endTime.split(':').map(Number)

      return startHour * 60 + startMinute <= now &&
        endHour * 60 + endMinute > now
    })

    const nextClass = schedule.find((course) => {
      const [hour, minute] = course.startTime.split(':').map(Number)

      return hour * 60 + minute > now
    })

    const classLines = schedule.map((course) =>
      `- **${course.courseCode}** (${course.type}) — ${formatRoutineTime(course.startTime)} to ${formatRoutineTime(course.endTime)}, Room **${course.room}**, Faculty **${course.faculty}**`
    ).join('\n')

    let status = ''

    if (!tomorrow && !requestedWeekday) {
      if (currentClass) {
        status = `\n\n**Currently ongoing:** ${currentClass.courseCode} in Room ${currentClass.room}.`
      } else if (nextClass) {
        status = `\n\n**Next class:** ${nextClass.courseCode} at ${formatRoutineTime(nextClass.startTime)} in Room ${nextClass.room}.`
      } else {
        status = '\n\nYou have no more classes scheduled for today.'
      }
    }

    return `Here is your class routine for **${selectedSection}**${lab ? ` (Lab group ${lab})` : ''} on **${dateLabel}**:\n\n${classLines}${status}`
  }

  const cleanTextForSpeech = (text) => {
    return text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\[([^\]]+)\]\((.*?)\)/g, '$1')
      .replace(/<[^>]*>/g, ' ')
      .replace(/[#>*_~|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  const stopSpeaking = () => {
    const audio = speechAudioRef.current

    if (audio) {
      audio.pause()
      audio.currentTime = 0
      audio.src = ''
    }

    if (speechUrlRef.current) {
      URL.revokeObjectURL(speechUrlRef.current)
      speechUrlRef.current = null
    }

    setSpeakingMessageId(null)

    setAssistantStatus(
      recording ? 'listening' : loading ? 'thinking' : 'idle'
    )
  }

  const speakAnswer = async (message) => {
    if (!message?.content) return

    stopSpeaking()

    const cleanText = cleanTextForSpeech(message.content)

    if (!cleanText) return

    setError('')
    setAssistantStatus('thinking')

    try {
      const response = await api.post(
        '/chatbot/speak/',
        { text: cleanText },
        { responseType: 'blob' }
      )

      const audioBlob = response.data

      if (!audioBlob || audioBlob.size === 0) {
        throw new Error('The generated audio is empty.')
      }

      const audioUrl = URL.createObjectURL(audioBlob)
      speechUrlRef.current = audioUrl

      const audio = speechAudioRef.current

      if (!audio) {
        throw new Error('Audio playback is unavailable.')
      }

      audio.src = audioUrl
      audio.load()

      setSpeakingMessageId(message.id)
      setAssistantStatus('speaking')

      await audio.play()
    } catch (err) {
      console.error('SPEECH GENERATION ERROR:', err)

      setError(
        err.response?.data?.error ||
        'Could not generate or play the spoken answer. Please try again.'
      )

      setSpeakingMessageId(null)
      setAssistantStatus('idle')
    }
  }

  const handleSpeechEnded = () => {
    setSpeakingMessageId(null)
    setAssistantStatus('idle')

    if (speechUrlRef.current) {
      URL.revokeObjectURL(speechUrlRef.current)
      speechUrlRef.current = null
    }
  }

  const handleVoiceToggle = () => {
    const nextValue = !voiceEnabled

    setVoiceEnabled(nextValue)
    voiceEnabledRef.current = nextValue

    if (!nextValue) {
      stopSpeaking()
    }
  }

  // FR-60: Submit or update a rating.
  // Failures are intentionally silent.
  const handleRating = async (message, rating) => {
    if (!message.messageId || ratingLoading[message.messageId]) return

    setRatingLoading((previous) => ({
      ...previous,
      [message.messageId]: true,
    }))

    try {
      await api.post('/chatbot/chat/feedback/', {
        message_id: message.messageId,
        rating,
      })

      setMessages((previous) =>
        previous.map((item) =>
          item.messageId === message.messageId
            ? { ...item, rating }
            : item
        )
      )
    } catch (err) {
      // Intentionally silent.
    } finally {
      setRatingLoading((previous) => ({
        ...previous,
        [message.messageId]: false,
      }))
    }
  }

  // FR-63: Open a saved conversation.
  const openConversation = async (id) => {
    if (loading || recording) return

    try {
      setHistoryLoading(true)

      const response = await api.get(`/chatbot/chat/history/${id}/`)
      const data = response.data

      const conversation = data.conversation || data
      const savedMessages = data.messages || conversation.messages || []

      const formattedMessages = savedMessages.map((message) => ({
        id: `saved-${message.id}`,
        messageId: message.role === 'assistant' ? message.id : null,
        role: message.role,
        content: message.content,
        rating: message.rating ?? null,
        sources: message.sources || [],
      }))

      setMessages(formattedMessages)
      setConversationId(conversation.id || id)
      setHistoryOpen(false)
      setError('')

      routinePendingRef.current = false
      routinePendingRequestRef.current = null
      routineSessionRef.current = { batch: '', section: '', lab: '' }

      setAssistantStatus('idle')
    } catch (err) {
      console.error('OPEN CHAT HISTORY ERROR:', err)
    } finally {
      setHistoryLoading(false)
    }
  }

  // FR-63: Delete a saved conversation.
  const deleteConversation = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this conversation? This action cannot be undone.'
    )

    if (!confirmed) return

    try {
      setDeletingConversationId(id)

      await api.delete(`/chatbot/chat/history/${id}/`)

      setChatHistory((previous) =>
        previous.filter((conversation) => conversation.id !== id)
      )

      if (conversationId === id) {
        handleNewChat()
      }
    } catch (err) {
      console.error('DELETE CHAT HISTORY ERROR:', err)
    } finally {
      setDeletingConversationId(null)
    }
  }

  const sendMessage = async (messageText = question) => {
    const trimmedQuestion = messageText.trim()

    if (!trimmedQuestion || loading) return

    stopSpeaking()

    const conversationHistory = getConversationHistory()

    setError('')
    setQuestion('')
    setLoading(true)
    setAssistantStatus('thinking')

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmedQuestion,
    }

    setMessages((previous) => [...previous, userMessage])

    try {
      const replyLanguage = getReplyLanguage(trimmedQuestion)
      replyLanguageRef.current = replyLanguage

      const routineAnswer = await getRoutineAnswer(trimmedQuestion)

      const response = routineAnswer
        ? null
        : await api.post('/chatbot/chat/', {
            question: `${getLanguageInstruction(trimmedQuestion)}\n\nUser's message: ${trimmedQuestion}`,
            history: conversationHistory,
            ...(guestMode ? {} : { conversation_id: conversationId }),
          })

      const assistantMessage = {
        id: crypto.randomUUID(),
        messageId: response?.data?.message_id || null,
        role: 'assistant',
        content: routineAnswer
          ? localizeRoutineAnswer(routineAnswer, replyLanguage)
          : response.data.answer,
        rating: response?.data?.rating ?? null,
      }

      if (response?.data?.conversation_id) {
        setConversationId(response.data.conversation_id)
      }

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ])

      if (!guestMode && response) {
        refreshChatHistory()
      }

      if (voiceEnabledRef.current) {
        await speakAnswer(assistantMessage)
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Something went wrong. Please try again.'
      )

      setAssistantStatus('idle')
    } finally {
      setLoading(false)

      if (speakingMessageId === null) {
        setAssistantStatus((previous) =>
          previous === 'thinking' ? 'idle' : previous
        )
      }

      inputRef.current?.focus()
    }
  }

  const handleRecordedAudio = async (audioBlob) => {
    const voiceStartTime = performance.now()

    if (!audioBlob || audioBlob.size === 0) {
      setError('The recording is empty. Please try again.')
      setAssistantStatus('idle')
      return
    }

    console.log(
      'VOICE AUDIO SIZE:',
      (audioBlob.size / (1024 * 1024)).toFixed(2),
      'MB'
    )

    const conversationHistory = getConversationHistory()

    const audioUrl = URL.createObjectURL(audioBlob)
    audioUrlsRef.current.add(audioUrl)

    const messageId = crypto.randomUUID()

    setMessages((previous) => [
      ...previous,
      {
        id: messageId,
        role: 'user',
        audioUrl,
        audioStatus: 'Transcribing voice message...',
      },
    ])

    setError('')
    setLoading(true)
    setAssistantStatus('thinking')

    try {
      const formData = new FormData()

      const extension = audioBlob.type.includes('ogg')
        ? 'ogg'
        : audioBlob.type.includes('mp4')
          ? 'mp4'
          : audioBlob.type.includes('wav')
            ? 'wav'
            : 'webm'

      formData.append(
        'audio',
        audioBlob,
        `voice-message.${extension}`
      )

      const transcriptionStartTime = performance.now()

      const transcriptionResponse = await api.post(
        '/chatbot/transcribe/',
        formData
      )

      console.log(
        'WHISPER TRANSCRIPTION TIME:',
        ((performance.now() - transcriptionStartTime) / 1000).toFixed(2),
        'seconds'
      )

      const transcription =
        transcriptionResponse.data.transcription?.trim()

      console.log('WHISPER TRANSCRIPTION:', transcription)

      if (!transcription) {
        throw new Error('No speech could be detected.')
      }

      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId
            ? {
                ...message,
                contextContent: transcription,
                audioStatus: 'Sending voice message...',
              }
            : message
        )
      )

      const chatStartTime = performance.now()

      const replyLanguage = getReplyLanguage(transcription)
      replyLanguageRef.current = replyLanguage

      const routineAnswer = await getRoutineAnswer(transcription)

      const chatResponse = routineAnswer
        ? null
        : await api.post('/chatbot/chat/', {
            question: `${getLanguageInstruction(transcription)}\n\nUser's message: ${transcription}`,
            history: conversationHistory,
            ...(guestMode ? {} : { conversation_id: conversationId }),
          })

      if (!routineAnswer) {
        console.log(
          'CHATBOT RESPONSE TIME:',
          ((performance.now() - chatStartTime) / 1000).toFixed(2),
          'seconds'
        )
      }

      console.log(
        'TOTAL VOICE PROCESSING TIME:',
        ((performance.now() - voiceStartTime) / 1000).toFixed(2),
        'seconds'
      )

      const assistantMessage = {
        id: crypto.randomUUID(),
        messageId: chatResponse?.data?.message_id || null,
        role: 'assistant',
        content: routineAnswer
          ? localizeRoutineAnswer(routineAnswer, replyLanguage)
          : chatResponse.data.answer,
        rating: chatResponse?.data?.rating ?? null,
      }

      if (chatResponse?.data?.conversation_id) {
        setConversationId(chatResponse.data.conversation_id)
      }

      setMessages((previous) => [
        ...previous.map((message) =>
          message.id === messageId
            ? {
                ...message,
                contextContent: transcription,
                audioStatus: '',
              }
            : message
        ),
        assistantMessage,
      ])

      if (!guestMode && chatResponse) {
        refreshChatHistory()
      }

      if (voiceEnabledRef.current) {
        await speakAnswer(assistantMessage)
      } else {
        setAssistantStatus('idle')
      }
    } catch (err) {
      console.error('VOICE PROCESSING ERROR:', err)

      console.log(
        'VOICE PROCESSING TIME BEFORE ERROR:',
        ((performance.now() - voiceStartTime) / 1000).toFixed(2),
        'seconds'
      )

      setError(
        err.response?.data?.error ||
        err.message ||
        'Voice processing failed. Please try again.'
      )

      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId
            ? {
                ...message,
                audioStatus: 'Could not process this voice message.',
              }
            : message
        )
      )

      setAssistantStatus('idle')
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const startRecording = async () => {
    if (loading || recording) return

    stopSpeaking()
    setError('')

    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder
    ) {
      setError('Audio recording is not supported by this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })

      audioStreamRef.current = stream

      let recorder

      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        recorder = new MediaRecorder(stream, {
          mimeType: 'audio/webm;codecs=opus',
        })
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        recorder = new MediaRecorder(stream, {
          mimeType: 'audio/webm',
        })
      } else {
        recorder = new MediaRecorder(stream)
      }

      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        })

        audioChunksRef.current = []

        stream.getTracks().forEach((track) => {
          track.stop()
        })

        audioStreamRef.current = null
        mediaRecorderRef.current = null

        await handleRecordedAudio(audioBlob)
      }

      recorder.start()

      setRecording(true)
      setAssistantStatus('listening')
    } catch (err) {
      setError(
        err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access.'
          : 'Could not access your microphone. Please try again.'
      )

      audioStreamRef.current?.getTracks().forEach((track) => {
        track.stop()
      })

      audioStreamRef.current = null
      setAssistantStatus('idle')
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current

    if (recorder && recorder.state === 'recording') {
      recorder.stop()
      setRecording(false)
      setAssistantStatus('thinking')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage()
  }

  const handleNewChat = () => {
    if (loading || recording) return

    stopSpeaking()
    setMessages([])
    setQuestion('')
    setError('')
    setConversationId(null)
    setHistoryOpen(false)
    setAssistantStatus('idle')

    routinePendingRef.current = false
    routinePendingRequestRef.current = null
    routineSessionRef.current = { batch: '', section: '', lab: '' }

    inputRef.current?.focus()
  }

  const handleLogout = () => {
    stopSpeaking()

    routinePendingRef.current = false
    routinePendingRequestRef.current = null

    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }

    audioStreamRef.current?.getTracks().forEach((track) => {
      track.stop()
    })

    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
    localStorage.removeItem('student_id')

    navigate('/')
  }

  const statusText = {
    idle: 'READY',
    listening: 'LISTENING',
    thinking: 'PROCESSING',
    speaking: 'SPEAKING',
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">

      <audio
        ref={speechAudioRef}
        onEnded={handleSpeechEnded}
        onError={() => {
          setSpeakingMessageId(null)
          setAssistantStatus('idle')
        }}
        className="hidden"
      />

      <header className="z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 transition-colors dark:border-slate-800 dark:bg-slate-900 md:px-8">
        <div className="flex items-center gap-3">

          <button
            onClick={() => navigate(guestMode ? '/' : '/dashboard')}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            title={guestMode ? 'Back to login' : 'Back to dashboard'}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <div>
            <h1>
              <CampusWiseLogo size="sm" showTagline={false} />
            </h1>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Intelligent Campus Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">

          <ThemeToggle />

          {!guestMode && (
            <button
              onClick={() => {
                setHistoryOpen((previous) => !previous)
                refreshChatHistory()
              }}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                historyOpen
                  ? 'border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
              title="View previous conversations"
            >
              <span>◷</span>
              <span className="hidden sm:inline">History</span>
            </button>
          )}

          <button
            onClick={handleVoiceToggle}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              voiceEnabled
                ? 'border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
            title="Toggle automatic voice responses"
          >
            <span className={`h-2 w-2 rounded-full ${
              voiceEnabled ? 'animate-pulse bg-cyan-500' : 'bg-slate-400'
            }`} />

            <span className="hidden sm:inline">
              Voice {voiceEnabled ? 'ON' : 'OFF'}
            </span>

            <span className="sm:hidden">
              {voiceEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            onClick={handleNewChat}
            disabled={loading || recording}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span className="text-lg">＋</span>
            <span className="hidden sm:inline">New chat</span>
          </button>

          <button
            onClick={handleLogout}
            className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
          >
            {guestMode ? 'Exit Guest' : 'Logout'}
          </button>
        </div>
      </header>

      {/* FR-63: Chat history panel */}
      {!guestMode && historyOpen && (
        <div className="fixed inset-0 z-30 flex">
          <button
            type="button"
            aria-label="Close chat history"
            onClick={() => setHistoryOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">

            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Chat history
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Your previous conversations
                </p>
              </div>

              <button
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Close history"
              >
                ✕
              </button>
            </div>

            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <button
                onClick={handleNewChat}
                disabled={loading || recording}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-600 disabled:opacity-50"
              >
                <span className="text-lg">＋</span>
                New conversation
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">

              {historyLoading ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Loading conversations...
                </p>
              ) : chatHistory.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    No previous conversations
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Your conversations will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {chatHistory.map((conversation) => (
                    <div
                      key={conversation.id}
                      className={`group flex items-center gap-2 rounded-xl border p-3 transition ${
                        conversationId === conversation.id
                          ? 'border-cyan-300 bg-cyan-50 dark:border-cyan-800 dark:bg-cyan-950/50'
                          : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        onClick={() => openConversation(conversation.id)}
                        disabled={historyLoading || loading}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                          {conversation.title || 'New Chat'}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {conversation.updated_at
                            ? new Date(conversation.updated_at).toLocaleString()
                            : ''}
                        </p>
                      </button>

                      <button
                        onClick={() => deleteConversation(conversation.id)}
                        disabled={deletingConversationId === conversation.id}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        title="Delete conversation"
                      >
                        {deletingConversationId === conversation.id ? '...' : '🗑'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <main className="flex min-h-0 flex-1 flex-col">

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6 md:py-10">

            {messages.length === 0 ? (
              <div className="flex min-h-[65vh] flex-col items-center justify-center text-center">

                <div className="relative mb-8 flex h-36 w-36 items-center justify-center">

                  <div className={`absolute inset-0 rounded-full border border-cyan-200 dark:border-cyan-800 ${
                    assistantStatus !== 'idle' ? 'animate-ping' : ''
                  }`} />

                  <div className="absolute inset-3 rounded-full border border-blue-200 dark:border-blue-900" />

                  <div className={`relative flex h-24 w-24 items-center justify-center rounded-full border border-cyan-200 bg-gradient-to-br from-blue-100 to-cyan-50 shadow-[0_0_45px_rgba(34,211,238,0.15)] dark:border-cyan-800 dark:from-blue-950 dark:to-cyan-950 ${
                    assistantStatus !== 'idle' ? 'animate-pulse' : ''
                  }`}>
                    <span className="text-5xl text-cyan-600 dark:text-cyan-300">✦</span>
                  </div>
                </div>

                <p className="mb-3 text-xs font-semibold tracking-[0.35em] text-cyan-600 dark:text-cyan-400">
                  CAMPUSWISE AI
                </p>

                <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white md:text-3xl">
                  {guestMode
                    ? 'Hello! What would you like to know?'
                    : 'How can I help you today?'}
                </h2>

                <p className="mt-3 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                  {guestMode
                    ? "Welcome to CampusWise. I'm here to help you explore Daffodil International University's Software Engineering Department. Ask me anything, and let's get started."
                    : 'Ask me anything about Daffodil International University. I can help you find university information, events, internships, and more.'}
                </p>

                <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => sendMessage(suggestion)}
                      disabled={loading || recording}
                      className="rounded-xl border border-slate-200 bg-white p-4 text-left text-sm text-slate-600 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-700 dark:hover:bg-slate-800"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-8">

                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.role === 'user'
                        ? 'justify-end'
                        : 'justify-start'
                    }`}
                  >

                    {message.role === 'assistant' && (
                      <div className="mr-3 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                        ✦
                      </div>
                    )}

                    <div
                      className={`max-w-[90%] md:max-w-[85%] ${
                        message.role === 'user'
                          ? 'rounded-2xl rounded-br-md border border-blue-200 bg-blue-50 px-4 py-3 text-slate-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100'
                          : 'min-w-0 flex-1 text-slate-800 dark:text-slate-200'
                      }`}
                    >

                      {message.role === 'user' ? (
                        <div>
                          {message.audioUrl ? (
                            <>
                              <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                                Voice message
                              </div>

                              <audio
                                controls
                                preload="metadata"
                                src={message.audioUrl}
                                className="w-full max-w-xs"
                              />

                              {message.audioStatus && (
                                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                                  {message.audioStatus}
                                </p>
                              )}
                            </>
                          ) : (
                            <p className="whitespace-pre-wrap break-words text-sm leading-7">
                              {message.content}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div>

                          <div className="prose prose-sm max-w-none break-words dark:prose-invert prose-headings:font-semibold prose-headings:text-slate-900 dark:prose-headings:text-white prose-h1:mb-4 prose-h1:mt-6 prose-h1:text-2xl prose-h2:mb-3 prose-h2:mt-6 prose-h2:text-xl prose-h3:mb-2 prose-h3:mt-5 prose-h3:text-lg prose-p:my-3 prose-p:leading-7 prose-p:text-slate-700 dark:prose-p:text-slate-300 prose-li:my-1 prose-strong:text-slate-900 dark:prose-strong:text-white prose-a:text-cyan-700 dark:prose-a:text-cyan-400 prose-blockquote:border-cyan-400 prose-blockquote:text-slate-600 dark:prose-blockquote:text-slate-300 prose-table:w-full prose-th:border prose-th:border-slate-200 prose-th:bg-slate-100 prose-th:px-3 prose-th:py-2 dark:prose-th:border-slate-700 dark:prose-th:bg-slate-800 prose-td:border prose-td:border-slate-200 prose-td:px-3 prose-td:py-2 dark:prose-td:border-slate-700">

                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                a: ({ ...props }) => (
                                  <a
                                    {...props}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  />
                                ),

                                pre: ({ ...props }) => (
                                  <pre
                                    {...props}
                                    className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-100"
                                  />
                                ),

                                code: ({ className, children, ...props }) => (
                                  <code
                                    className={`${className || ''} rounded bg-slate-100 px-1 py-0.5 text-sm text-cyan-800 dark:bg-slate-800 dark:text-cyan-300`}
                                    {...props}
                                  >
                                    {children}
                                  </code>
                                ),

                                table: ({ ...props }) => (
                                  <div className="my-4 overflow-x-auto">
                                    <table
                                      {...props}
                                      className="w-full border-collapse text-left text-sm"
                                    />
                                  </div>
                                ),
                              }}
                            >
                              {message.content
                                .replace(/\\?&lt;br\s*\/?&gt;/gi, '\n')
                                .replace(/\\?<br\s*\/?>/gi, '\n')
                                .replace(/&amp;#x20;|&#x20;|&nbsp;/gi, ' ')
                              }
                            </ReactMarkdown>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">

                            {speakingMessageId === message.id ? (
                              <button
                                onClick={stopSpeaking}
                                className="flex items-center gap-2 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 dark:hover:bg-cyan-900"
                              >
                                <span>■</span>
                                Stop speaking
                              </button>
                            ) : (
                              <button
                                onClick={() => speakAnswer(message)}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-cyan-200 hover:bg-cyan-50 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-400 dark:hover:border-cyan-800 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
                              >
                                <span>🔊</span>
                                Read aloud
                              </button>
                            )}
                          </div>

                          {/* FR-60: Five-star feedback */}
                          {message.messageId && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                Rate this answer:
                              </span>

                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() => handleRating(message, star)}
                                    disabled={Boolean(ratingLoading[message.messageId])}
                                    aria-label={`Rate ${star} out of 5 stars`}
                                    title={`${star} out of 5 stars`}
                                    className={`text-xl leading-none transition hover:scale-110 disabled:cursor-wait ${
                                      message.rating >= star
                                        ? 'text-amber-400'
                                        : 'text-slate-300 hover:text-amber-400 dark:text-slate-600'
                                    }`}
                                  >
                                    ★
                                  </button>
                                ))}
                              </div>

                              {message.rating && (
                                <span className="text-xs text-slate-400">
                                  {message.rating}/5
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                      ✦
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-500" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-500 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-500 [animation-delay:300ms]" />
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                        Thinking
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white px-4 py-4 transition-colors dark:border-slate-800 dark:bg-slate-900">

          <div className="mx-auto mb-3 flex max-w-3xl items-center justify-center gap-2">

            <div className={`h-2 w-2 rounded-full ${
              assistantStatus === 'listening'
                ? 'animate-pulse bg-red-500'
                : assistantStatus === 'speaking'
                  ? 'animate-pulse bg-cyan-500'
                  : assistantStatus === 'thinking'
                    ? 'animate-pulse bg-yellow-500'
                    : 'bg-green-500'
            }`} />

            <span className="text-[10px] font-semibold tracking-[0.25em] text-slate-500 dark:text-slate-400">
              {statusText[assistantStatus]}
            </span>

            {assistantStatus === 'speaking' && (
              <div className="ml-2 flex h-4 items-center gap-1">
                <span className="h-2 w-1 animate-pulse rounded-full bg-cyan-500" />
                <span className="h-4 w-1 animate-pulse rounded-full bg-cyan-500 [animation-delay:100ms]" />
                <span className="h-3 w-1 animate-pulse rounded-full bg-cyan-500 [animation-delay:200ms]" />
                <span className="h-4 w-1 animate-pulse rounded-full bg-cyan-500 [animation-delay:300ms]" />
                <span className="h-2 w-1 animate-pulse rounded-full bg-cyan-500 [animation-delay:400ms]" />
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="mx-auto max-w-3xl"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 shadow-sm transition focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-100 dark:border-slate-700 dark:bg-slate-800 dark:focus-within:border-cyan-600 dark:focus-within:ring-cyan-950">

              <textarea
                ref={inputRef}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSubmit(e)
                  }
                }}
                placeholder={
                  guestMode
                    ? 'Ask me about DIU Software Engineering...'
                    : 'Message CampusWise...'
                }
                rows={1}
                maxLength={2000}
                disabled={loading || recording}
                className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-50 dark:text-white dark:placeholder:text-slate-500"
              />

              {recording ? (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700"
                  title="Stop recording"
                >
                  <span>■</span>
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={loading}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:border-cyan-700 dark:hover:bg-slate-700 dark:hover:text-cyan-300"
                  title="Start voice recording"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="2" width="6" height="12" rx="3" />
                    <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
                    <path d="M12 19v3" />
                  </svg>
                </button>
              )}

              <button
                type="submit"
                disabled={!question.trim() || loading || recording}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500 text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-700 dark:disabled:text-slate-500"
                title="Send message"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5" />
                  <path d="m5 12 7-7 7 7" />
                </svg>
              </button>
            </div>

            <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
              CampusWise AI can make mistakes. Verify important information.
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}

export default Chatbot
