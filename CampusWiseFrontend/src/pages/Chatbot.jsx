
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import api from '../services/api'

function Chatbot() {
  const navigate = useNavigate()
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const mediaRecorderRef = useRef(null)
  const audioStreamRef = useRef(null)
  const audioChunksRef = useRef([])
  const audioUrlsRef = useRef(new Set())
  const utterancesRef = useRef([])

  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [speakingMessageId, setSpeakingMessageId] = useState(null)

  const suggestions = [
    'What facilities are available at DIU?',
    'Tell me about available internships.',
    'How can I access university services?',
    'What should I know as a DIU student?',
  ]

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

      window.speechSynthesis?.cancel()

      audioUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url)
      })
    }
  }, [])

  // Build conversation history for the backend.
  // Audio messages use their hidden transcription as context.
  const getConversationHistory = () => {
    return messages
      .map((message) => ({
        role: message.role,
        content: message.content || message.contextContent || '',
      }))
      .filter((message) => message.content.trim())
      .slice(-10)
  }

  const sendMessage = async (messageText = question) => {
    const trimmedQuestion = messageText.trim()

    if (!trimmedQuestion || loading) return

    // Capture previous messages before adding the new question.
    const conversationHistory = getConversationHistory()

    setError('')
    setQuestion('')
    setLoading(true)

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

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: response.data.answer,
        },
      ])
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleRecordedAudio = async (audioBlob) => {
    if (!audioBlob || audioBlob.size === 0) {
      setError('The recording is empty. Please try again.')
      return
    }

    // Capture previous messages before adding the voice message.
    const conversationHistory = getConversationHistory()

    const audioUrl = URL.createObjectURL(audioBlob)
    audioUrlsRef.current.add(audioUrl)

    const messageId = Date.now()

    // The user's voice message is displayed as audio only.
    // Its transcription is stored privately for conversation history.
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

      const transcriptionResponse = await api.post(
        '/chatbot/transcribe/',
        formData
      )

      const transcription =
        transcriptionResponse.data.transcription?.trim()

      if (!transcription) {
        throw new Error('No speech could be detected.')
      }

      // Store transcription privately without displaying it.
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

      const chatResponse = await api.post('/chatbot/chat/', {
        question: transcription,
        history: conversationHistory,
      })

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
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: chatResponse.data.answer,
        },
      ])
    } catch (err) {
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
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const startRecording = async () => {
    if (loading || recording) return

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
        audio: true,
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
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current

    if (recorder && recorder.state === 'recording') {
      recorder.stop()
      setRecording(false)
    }
  }

  // Divide mixed Bengali-English text into language-specific parts.
  const splitTextByLanguage = (text) => {
    const cleanedText = text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\[([^\]]+)\]\(.*?\)/g, '$1')
      .replace(/[#>*_~|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    const tokens = cleanedText.match(
      /[\u0980-\u09FF]+|[A-Za-z0-9]+|[^\u0980-\u09FFA-Za-z0-9]+/g
    ) || []

    const segments = []

    tokens.forEach((token) => {
      if (!token.trim()) {
        if (segments.length > 0) {
          segments[segments.length - 1].text += token
        }
        return
      }

      // Ignore punctuation-only tokens when choosing a language.
      if (!/[\u0980-\u09FFA-Za-z0-9]/.test(token)) {
        if (segments.length > 0) {
          segments[segments.length - 1].text += token
        }
        return
      }

      const language = /[\u0980-\u09FF]/.test(token)
        ? 'bn-BD'
        : 'en-US'

      const previous = segments[segments.length - 1]

      if (previous && previous.language === language) {
        previous.text += token
      } else {
        segments.push({
          language,
          text: token,
        })
      }
    })

    return segments.filter((segment) => segment.text.trim())
  }

  const speakAnswer = (message) => {
    if (!window.speechSynthesis) {
      setError('Speech playback is not supported by this browser.')
      return
    }

    window.speechSynthesis.cancel()
    utterancesRef.current = []
    setSpeakingMessageId(null)

    const segments = splitTextByLanguage(message.content)

    if (segments.length === 0) return

    const voices = window.speechSynthesis.getVoices()

    const utterances = segments.map((segment) => {
      const utterance = new SpeechSynthesisUtterance(
        segment.text.trim()
      )

      utterance.lang = segment.language
      utterance.rate = 1
      utterance.pitch = 1

      const preferredVoice = voices.find((voice) =>
        segment.language === 'bn-BD'
          ? voice.lang.toLowerCase().startsWith('bn')
          : voice.lang.toLowerCase().startsWith('en')
      )

      if (preferredVoice) {
        utterance.voice = preferredVoice
      }

      return utterance
    })

    utterancesRef.current = utterances

    utterances.forEach((utterance, index) => {
      utterance.onstart = () => {
        setSpeakingMessageId(message.id)
      }

      utterance.onend = () => {
        if (index === utterances.length - 1) {
          setSpeakingMessageId(null)
          utterancesRef.current = []
        }
      }

      utterance.onerror = (event) => {
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setError(
            'Could not play the spoken answer. Check your browser voices.'
          )
        }

        setSpeakingMessageId(null)
        utterancesRef.current = []
      }
    })

    utterances.forEach((utterance) => {
      window.speechSynthesis.speak(utterance)
    })
  }

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel()
    utterancesRef.current = []
    setSpeakingMessageId(null)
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

  return (
    <div className="flex h-screen flex-col bg-white text-gray-900">

      <header className="z-10 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
            title="Back to dashboard"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <div>
            <h1 className="text-lg font-bold text-gray-900">
              CampusWise
            </h1>
            <p className="text-xs text-gray-500">
              Smart Campus Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleNewChat}
            disabled={loading || recording}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
          >
            <span className="text-lg">＋</span>
            <span className="hidden sm:inline">New chat</span>
          </button>

          <button
            onClick={handleLogout}
            className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6 md:py-10">

            {messages.length === 0 ? (
              <div className="flex min-h-[65vh] flex-col items-center justify-center text-center">
                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white shadow-lg shadow-blue-200">
                  ✦
                </div>

                <h2 className="text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl">
                  How can I help you today?
                </h2>

                <p className="mt-3 max-w-md text-sm leading-6 text-gray-500">
                  Ask me anything about Daffodil International University.
                  I can help you find university information, events,
                  internships, and more.
                </p>

                <div className="mt-9 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => sendMessage(suggestion)}
                      disabled={loading || recording}
                      className="rounded-xl border border-gray-200 bg-white p-4 text-left text-sm text-gray-700 transition hover:border-blue-300 hover:bg-blue-50 disabled:opacity-50"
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
                      <div className="mr-3 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm text-white">
                        ✦
                      </div>
                    )}

                    <div
                      className={`max-w-[90%] md:max-w-[85%] ${
                        message.role === 'user'
                          ? 'rounded-2xl rounded-br-md bg-gray-100 px-4 py-3 text-gray-900'
                          : 'min-w-0 flex-1 text-gray-800'
                      }`}
                    >
                      {message.role === 'user' ? (
                        <div>
                          {message.audioUrl ? (
                            <>
                              <div className="mb-2 text-xs font-medium text-gray-500">
                                Voice message
                              </div>

                              <audio
                                controls
                                preload="metadata"
                                src={message.audioUrl}
                                className="w-full max-w-xs"
                              />

                              {message.audioStatus && (
                                <p className="mt-2 text-xs text-gray-500">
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
                          <div className="prose prose-sm max-w-none break-words prose-headings:font-semibold prose-headings:text-gray-900 prose-h1:mb-4 prose-h1:mt-6 prose-h1:text-2xl prose-h2:mb-3 prose-h2:mt-6 prose-h2:text-xl prose-h3:mb-2 prose-h3:mt-5 prose-h3:text-lg prose-p:my-3 prose-p:leading-7 prose-li:my-1 prose-strong:text-gray-900 prose-a:text-blue-600 prose-blockquote:border-blue-400 prose-blockquote:text-gray-600 prose-table:w-full prose-th:border prose-th:border-gray-200 prose-th:bg-gray-100 prose-th:px-3 prose-th:py-2 prose-td:border prose-td:border-gray-200 prose-td:px-3 prose-td:py-2">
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
                                    className="overflow-x-auto rounded-xl bg-gray-900 p-4 text-sm text-gray-100"
                                  />
                                ),
                                code: ({ className, children, ...props }) => (
                                  <code
                                    className={`${className || ''} rounded bg-gray-100 px-1 py-0.5 text-sm text-gray-800`}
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
                              {message.content}
                            </ReactMarkdown>
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            {speakingMessageId === message.id ? (
                              <button
                                onClick={stopSpeaking}
                                className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-100"
                              >
                                <span>■</span>
                                Stop
                              </button>
                            ) : (
                              <button
                                onClick={() => speakAnswer(message)}
                                className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-100"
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
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm text-white">
                      ✦
                    </div>

                    <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:300ms]" />
                      <span className="ml-2 text-xs text-gray-500">
                        Thinking
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="border-t border-gray-100 bg-white px-4 py-4 md:px-6">
          <form
            onSubmit={handleSubmit}
            className="mx-auto max-w-3xl"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-gray-300 bg-white p-2 shadow-sm transition focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">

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
                placeholder="Message CampusWise..."
                rows={1}
                maxLength={2000}
                disabled={loading || recording}
                className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-50"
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
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Start voice recording"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="9" y="2" width="6" height="12" rx="3" />
                    <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
                    <path d="M12 19v3" />
                  </svg>
                </button>
              )}

              <button
                type="submit"
                disabled={!question.trim() || loading || recording}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                title="Send message"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 19V5" />
                  <path d="m5 12 7-7 7 7" />
                </svg>
              </button>
            </div>

            <p className="mt-3 text-center text-xs text-gray-400">
              CampusWise AI can make mistakes. Verify important information.
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}

export default Chatbot
