
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import api from '../services/api'
import CampusWiseLogo from '../components/CampusWiseLogo'
import ThemeToggle from '../components/ThemeToggle'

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

  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')

  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState(null)
  const [assistantStatus, setAssistantStatus] = useState('idle')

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

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled
  }, [voiceEnabled])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages, loading])

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop()
      }

      audioStreamRef.current?.getTracks().forEach((track) => {
        track.stop()
      })

      if (speechAudioRef.current) {
        speechAudioRef.current.pause()
        speechAudioRef.current.src = ''
      }

      audioUrlsRef.current.forEach((url) => {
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
      id: Date.now(),
      role: 'user',
      content: trimmedQuestion,
    }

    setMessages((previous) => [...previous, userMessage])

    try {
      const response = await api.post('/chatbot/chat/', {
        question: trimmedQuestion,
        history: conversationHistory,
      })

      const assistantMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response.data.answer,
      }

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ])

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

    const messageId = Date.now()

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

      const chatResponse = await api.post('/chatbot/chat/', {
        question: transcription,
        history: conversationHistory,
      })

      console.log(
        'CHATBOT RESPONSE TIME:',
        ((performance.now() - chatStartTime) / 1000).toFixed(2),
        'seconds'
      )

      console.log(
        'TOTAL VOICE PROCESSING TIME:',
        ((performance.now() - voiceStartTime) / 1000).toFixed(2),
        'seconds'
      )

      const assistantMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: chatResponse.data.answer,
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
      setError(
        'Audio recording is not supported by this browser.'
      )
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
    setAssistantStatus('idle')

    inputRef.current?.focus()
  }

  const handleLogout = () => {
    stopSpeaking()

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

                          <div className="mt-3 flex items-center gap-2">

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

        <div className="border-t border-slate-200 bg-white px-4 py-4 transition-colors dark:border-slate-800 dark:bg-slate-900 md:px-6">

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
