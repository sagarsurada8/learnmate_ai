'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, BrainCircuit, Copy, FileText, Sparkles } from 'lucide-react'
import { tutorApi, getApiError } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

const suggestions = [
  'Explain the main idea in simple terms.',
  'Why is this concept important?',
  'How are the key ideas connected?',
  'Summarize the most important points.',
]

export default function TutorPage() {
  const { selectedDocument, selectedDocumentId, chatMessages, setChatMessages, language, notify } = useLearning()
  const [prompt, setPrompt] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const reduce = useReducedMotion()

  const submit = async (event) => {
    event.preventDefault()
    const text = prompt.trim()
    if (!text || !selectedDocumentId || asking) return
    setPrompt('')
    setError('')
    setChatMessages((messages) => [...messages, { role: 'user', content: text, id: crypto.randomUUID() }])
    setAsking(true)
    try {
      const response = await tutorApi.ask(selectedDocumentId, text, language)
      setChatMessages((messages) => [...messages, {
        role: 'assistant',
        content: response.answer,
        sources: response.sources || [],
        id: crypto.randomUUID(),
      }])
    } catch (cause) {
      const message = getApiError(cause, 'The tutor could not answer right now.')
      setError(message)
      notify(message, 'error')
    } finally {
      setAsking(false)
    }
  }

  const copy = async (content) => {
    try {
      await navigator.clipboard.writeText(content)
      notify('Tutor response copied.')
    } catch {
      notify('Clipboard access is unavailable in this browser.', 'error')
    }
  }

  return (
    <div className="page-stack">
      <PageHeading eyebrow="GROUNDED IN YOUR MATERIALS" title="Your personal AI tutor" description="Explore concepts deeply. Every answer is retrieved from the study material you selected." />

      <section className="chat-workspace">
        <div className="chat-heading">
          <div className="ai-avatar"><BrainCircuit size={20} /></div>
          <div><strong>LearnMate Tutor</strong><span>{selectedDocument ? `Grounded in ${selectedDocument.filename}` : 'Select a study document to begin'}</span></div>
          {selectedDocument && <span className="grounded-badge"><i /> DOCUMENT GROUNDED</span>}
        </div>

        <div className="chat-messages" aria-live="polite">
          {!chatMessages.length && (
            <div className="chat-welcome">
              <div className="welcome-orbit"><Sparkles size={22} /></div>
              <h3>What would you like to understand?</h3>
              <p>Ask a question about your selected material. LearnMate retrieves relevant passages and cites their pages.</p>
              <div className="suggestion-grid">
                {suggestions.map((item) => <button key={item} type="button" className="suggestion-chip" onClick={() => setPrompt(item)} disabled={!selectedDocumentId}>{item}<ArrowUp size={13} /></button>)}
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {chatMessages.map((message) => (
              <motion.article
                key={message.id}
                className={`chat-message chat-message-${message.role}`}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduce ? 0 : 0.2 }}
              >
                {message.role === 'assistant' && <div className="message-avatar"><BrainCircuit size={15} /></div>}
                <div className="message-body">
                  <div className="message-meta"><span>{message.role === 'user' ? 'YOU' : 'LEARNMATE AI'}</span>{message.role === 'assistant' && <button className="copy-button" onClick={() => copy(message.content)}><Copy size={13} /> Copy</button>}</div>
                  {message.role === 'assistant' ? (
                    <div className="markdown-answer"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div>
                  ) : <p className="message-text">{message.content}</p>}
                  {!!message.sources?.length && (
                    <div className="source-list">
                      <p className="eyebrow">RETRIEVED SOURCES</p>
                      {message.sources.map((source, index) => (
                        <div className="source-card" key={`${message.id}-${source.page}-${index}`}>
                          <span className="source-page"><FileText size={13} /> Page {source.page}</span>
                          <p>{source.excerpt}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>

          {asking && (
            <div className="chat-message chat-message-assistant" role="status" aria-label="Tutor is thinking">
              <div className="message-avatar"><BrainCircuit size={15} /></div>
              <div className="typing-bubble"><span /><span /><span /></div>
            </div>
          )}
        </div>

        {error && <p className="inline-alert" role="alert">{error}</p>}
        <form className="chat-composer" onSubmit={submit}>
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder={selectedDocumentId ? 'Ask about a concept in your material…' : 'Choose a document from the top bar to start'}
            rows={1}
            disabled={!selectedDocumentId || asking}
            aria-label="Ask the AI tutor"
          />
          <span className="composer-hint">Enter to send · Shift + Enter for a new line</span>
          <button type="submit" className="send-button" disabled={!selectedDocumentId || !prompt.trim() || asking} aria-label="Send question">
            <ArrowUp size={18} />
          </button>
        </form>
        <p className="chat-disclaimer"><Sparkles size={13} /> Answers are limited to retrieved document evidence. Check the cited pages in your source material.</p>
      </section>
    </div>
  )
}
