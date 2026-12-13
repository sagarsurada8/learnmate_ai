import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  BarChart3,
  BookOpen,
  Brain,
  FileText,
  Loader2,
  Send,
  Trash2,
  Upload,
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const api = axios.create({ baseURL: API_URL })

function App() {
  const [tab, setTab] = useState('study')
  const [documents, setDocuments] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [file, setFile] = useState(null)
  const [textTitle, setTextTitle] = useState('')
  const [text, setText] = useState('')
  const [topics, setTopics] = useState([])
  const [documentData, setDocumentData] = useState(null)
  const [question, setQuestion] = useState('')
  const [chat, setChat] = useState([])
  const [questions, setQuestions] = useState([])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [evaluation, setEvaluation] = useState(null)
  const [progress, setProgress] = useState(null)
  const [questionType, setQuestionType] = useState('mixed')
  const [difficulty, setDifficulty] = useState('medium')
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadDocuments = async () => {
    try {
      const response = await api.get('/api/documents')
      setDocuments(response.data.documents)
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not load documents.')
    }
  }

  const loadTopics = async (documentId) => {
    if (!documentId) return
    try {
      const response = await api.get(`/api/documents/${documentId}/topics`)
      setTopics(response.data.topics)
    } catch (err) {
      setTopics([])
    }
  }

  const loadProgress = async (documentId) => {
    if (!documentId) return
    try {
      const response = await api.get(`/api/progress/${documentId}`)
      setProgress(response.data)
    } catch (err) {
      setProgress(null)
      setError(err.response?.data?.detail || 'Could not load analytics.')
    }
  }

  useEffect(() => {
    loadDocuments()
  }, [])

  useEffect(() => {
    if (selectedId) {
      loadTopics(selectedId)
      loadProgress(selectedId)
    }
  }, [selectedId])

  const selectDocument = (document) => {
    setSelectedId(document.id)
    setDocumentData(document)
    setChat([])
    setQuestions([])
    setEvaluation(null)
    setError('')
  }

  const uploadPdf = async () => {
    if (!file) return
    setLoading('upload')
    setError('')
    setNotice('')
    const formData = new FormData()
    formData.append('file', file)
    try {
      const response = await api.post('/api/documents/upload', formData)
      setDocumentData(response.data)
      setSelectedId(response.data.document_id)
      await loadDocuments()
      await loadTopics(response.data.document_id)
      setNotice(response.data.message)
    } catch (err) {
      setError(err.response?.data?.detail || 'PDF upload failed.')
    } finally {
      setLoading('')
    }
  }

  const uploadText = async () => {
    setLoading('text')
    setError('')
    setNotice('')
    try {
      const response = await api.post('/api/documents/text', {
        title: textTitle || 'Pasted study notes',
        text,
      })
      setDocumentData(response.data)
      setSelectedId(response.data.document_id)
      await loadDocuments()
      await loadTopics(response.data.document_id)
      setNotice('Text notes stored successfully.')
      setText('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not store text notes.')
    } finally {
      setLoading('')
    }
  }

  const deleteDocument = async (documentId) => {
    setLoading(`delete-${documentId}`)
    setError('')
    try {
      await api.delete(`/api/documents/${documentId}`)
      if (selectedId === documentId) {
        setSelectedId('')
        setDocumentData(null)
        setTopics([])
        setProgress(null)
        setChat([])
        setQuestions([])
      }
      await loadDocuments()
      setNotice('Document deleted.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete document.')
    } finally {
      setLoading('')
    }
  }

  const askQuestion = async (event) => {
    event.preventEvent?.()
    if (event?.preventDefault) event.preventDefault()
    if (!selectedId || !question.trim()) return
    setLoading('chat')
    setError('')
    const currentQuestion = question.trim()
    try {
      const response = await api.post('/api/chat/', {
        document_id: selectedId,
        question: currentQuestion,
      })
      setChat((previous) => [
        ...previous,
        { question: currentQuestion, answer: response.data.answer, sources: response.data.sources || [] },
      ])
      setQuestion('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not get an answer.')
    } finally {
      setLoading('')
    }
  }

  const generateQuestions = async (weakTopicId = null) => {
    if (!selectedId) return
    setLoading('questions')
    setError('')
    setEvaluation(null)
    setAnswer('')
    setQuestionIndex(0)
    try {
      const response = await api.post('/api/assessment/generate', {
        document_id: selectedId,
        question_type: questionType,
        count: 5,
        difficulty,
        topic_id: weakTopicId,
      })
      setQuestions(response.data.questions)
    } catch (err) {
      setError(err.response?.data?.detail || 'Question generation failed.')
    } finally {
      setLoading('')
    }
  }

  const practiceWeakTopics = async () => {
    if (!selectedId) return
    setLoading('practice')
    setError('')
    try {
      const response = await api.post('/api/practice/weak-topics', {
        document_id: selectedId,
        count: 5,
      })
      setQuestions(response.data.questions)
      setQuestionIndex(0)
      setEvaluation(null)
      setAnswer('')
      setTab('practice')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not generate weak-topic practice.')
    } finally {
      setLoading('')
    }
  }

  const submitAnswer = async () => {
    if (!answer.trim() || !questions[questionIndex]) return
    setLoading('evaluation')
    setError('')
    try {
      const current = questions[questionIndex]
      const response = await api.post('/api/assessment/evaluate', {
        document_id: selectedId,
        question_id: current.id,
        topic_id: current.topic_id,
        question: current.question,
        student_answer: answer,
      })
      setEvaluation(response.data)
      await loadProgress(selectedId)
    } catch (err) {
      setError(err.response?.data?.detail || 'Answer evaluation failed.')
    } finally {
      setLoading('')
    }
  }

  const tabs = [
    ['study', 'Study'],
    ['library', 'Library'],
    ['tutor', 'AI Tutor'],
    ['practice', 'Practice'],
    ['analytics', 'Analytics'],
  ]

  const selectedDocument = documents.find((item) => item.id === selectedId)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white px-4 py-5 md:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-indigo-700">
              <BookOpen /> LearnMate AI
            </h1>
            <p className="mt-1 text-sm text-slate-500">Personal AI Study Tutor</p>
          </div>
          {selectedDocument && (
            <p className="hidden max-w-xs truncate text-sm text-slate-600 md:block">
              Context: <strong>{selectedDocument.filename}</strong>
            </p>
          )}
        </div>
      </header>

      <nav className="sticky top-0 z-10 border-b bg-white">
        <div className="mx-auto flex max-w-6xl overflow-x-auto px-4">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`whitespace-nowrap px-4 py-3 text-sm font-semibold ${
                tab === id ? 'border-b-2 border-indigo-600 text-indigo-700' : 'text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        {error && <div className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {notice && <div className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">{notice}</div>}

        {tab === 'study' && (
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-xl font-bold"><Upload className="text-indigo-600" /> Upload PDF</h2>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                className="mt-5 block w-full text-sm"
              />
              <button
                onClick={uploadPdf}
                disabled={!file || !!loading}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                {loading === 'upload' ? <Loader2 className="animate-spin" /> : <Upload size={18} />}
                Process PDF
              </button>
            </section>

            <section className="rounded-2xl border bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-xl font-bold"><FileText className="text-indigo-600" /> Paste study notes</h2>
              <input
                value={textTitle}
                onChange={(event) => setTextTitle(event.target.value)}
                placeholder="Document title"
                className="mt-5 w-full rounded-xl border px-4 py-3"
              />
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Paste plain-text study material..."
                rows={7}
                className="mt-3 w-full rounded-xl border p-4"
              />
              <button
                onClick={uploadText}
                disabled={text.trim().length < 20 || !!loading}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                {loading === 'text' ? <Loader2 className="animate-spin" /> : <FileText size={18} />}
                Store Notes
              </button>
            </section>

            {documentData && (
              <section className="rounded-2xl border bg-green-50 p-6 md:col-span-2">
                <h3 className="font-bold text-green-800">Document ready</h3>
                <p className="mt-2 text-sm text-green-800">{documentData.filename}</p>
                <p className="text-sm text-green-800">
                  {documentData.total_pages} page(s) · {documentData.total_chunks} chunk(s)
                </p>
                {topics.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {topics.map((topic) => (
                      <span key={topic.id} className="rounded-full bg-white px-3 py-1 text-xs text-green-800">{topic.name}</span>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {tab === 'library' && (
          <section className="rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-bold">Document Library</h2>
            {documents.length === 0 ? (
              <p className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-slate-500">No documents uploaded yet.</p>
            ) : (
              <div className="mt-5 space-y-3">
                {documents.map((document) => (
                  <div key={document.id} className={`flex items-center justify-between rounded-xl border p-4 ${selectedId === document.id ? 'border-indigo-500 bg-indigo-50' : ''}`}>
                    <button onClick={() => selectDocument(document)} className="text-left">
                      <p className="font-semibold">{document.filename}</p>
                      <p className="text-xs text-slate-500">{document.file_type} · {document.total_pages} pages · {document.total_chunks} chunks</p>
                    </button>
                    <button
                      onClick={() => deleteDocument(document.id)}
                      disabled={!!loading}
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                      aria-label="Delete document"
                    >
                      {loading === `delete-${document.id}` ? <Loader2 className="animate-spin" size={18} /> : <Trash2 size={18} />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'tutor' && (
          <section className="rounded-2xl border bg-white p-6">
            <h2 className="flex items-center gap-2 text-xl font-bold"><Brain className="text-indigo-600" /> AI Tutor</h2>
            {!selectedId ? (
              <p className="mt-6 text-slate-500">Select or upload a document first.</p>
            ) : (
              <>
                <div className="mt-5 max-h-[430px] space-y-4 overflow-y-auto">
                  {chat.map((item, index) => (
                    <div key={index} className="space-y-2">
                      <p className="ml-auto max-w-[85%] rounded-xl bg-indigo-600 p-3 text-white">{item.question}</p>
                      <div className="max-w-[95%] rounded-xl bg-slate-100 p-4">
                        <p className="whitespace-pre-wrap text-sm">{item.answer}</p>
                        {item.sources?.length > 0 && (
                          <div className="mt-3 border-t pt-3">
                            {item.sources.map((source, sourceIndex) => (
                              <p key={sourceIndex} className="text-xs text-slate-500">Page {source.page}: {source.excerpt}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {chat.length === 0 && <p className="rounded-xl bg-indigo-50 p-5 text-center text-sm text-slate-600">Ask a document-grounded question.</p>}
                </div>
                <form onSubmit={askQuestion} className="mt-5 flex gap-3">
                  <input
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Ask a question..."
                    className="min-w-0 flex-1 rounded-xl border px-4 py-3"
                  />
                  <button disabled={loading === 'chat' || !question.trim()} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
                    {loading === 'chat' ? <Loader2 className="animate-spin" /> : <Send size={18} />} Ask
                  </button>
                </form>
              </>
            )}
          </section>
        )}

        {tab === 'practice' && (
          <section className="rounded-2xl border bg-white p-6">
            <h2 className="flex items-center gap-2 text-xl font-bold"><Brain className="text-indigo-600" /> Practice</h2>
            {!selectedId ? (
              <p className="mt-6 text-slate-500">Select or upload a document first.</p>
            ) : questions.length === 0 ? (
              <div className="mt-5 grid gap-3 md:grid-cols-3">
                <select value={questionType} onChange={(event) => setQuestionType(event.target.value)} className="rounded-xl border px-4 py-3">
                  <option value="mixed">Mixed</option>
                  <option value="why">Why</option>
                  <option value="how">How</option>
                  <option value="scenario">Scenario</option>
                  <option value="explain">Explain in your own words</option>
                  <option value="identify_mistake">Find the mistake</option>
                </select>
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-xl border px-4 py-3">
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                <button onClick={() => generateQuestions()} disabled={!!loading} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">
                  Generate Questions
                </button>
                <button onClick={practiceWeakTopics} disabled={!!loading} className="rounded-xl border border-indigo-600 px-5 py-3 font-semibold text-indigo-700 md:col-span-3">
                  Practice Weak Topics
                </button>
              </div>
            ) : (
              <div className="mt-5">
                <p className="mb-3 text-sm font-semibold text-indigo-700">Question {questionIndex + 1} of {questions.length}</p>
                <div className="rounded-xl bg-indigo-50 p-5">
                  <p className="text-xs uppercase text-indigo-600">{questions[questionIndex].type}</p>
                  <p className="mt-2 text-lg font-semibold">{questions[questionIndex].question}</p>
                </div>
                <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} disabled={!!evaluation} rows={5} className="mt-4 w-full rounded-xl border p-4" placeholder="Write your answer..." />
                {!evaluation ? (
                  <button onClick={submitAnswer} disabled={!!loading || !answer.trim()} className="mt-4 w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">
                    {loading === 'evaluation' ? 'Evaluating...' : 'Submit Answer'}
                  </button>
                ) : (
                  <div className="mt-5 space-y-3">
                    <p className="text-3xl font-bold text-indigo-700">{evaluation.score}/10</p>
                    {evaluation.needs_more_context && <p className="rounded-xl bg-amber-50 p-4 text-amber-800">The uploaded material is insufficient to evaluate this answer reliably.</p>}
                    <p><strong>Explanation:</strong> {evaluation.explanation}</p>
                    <p><strong>Improvement:</strong> {evaluation.improvement_tip}</p>
                    {evaluation.source_pages?.length > 0 && <p className="text-sm text-slate-500">Source pages: {evaluation.source_pages.join(', ')}</p>}
                    {questionIndex < questions.length - 1 ? (
                      <button onClick={() => { setQuestionIndex((index) => index + 1); setAnswer(''); setEvaluation(null) }} className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">Next Question</button>
                    ) : (
                      <button onClick={() => { setQuestions([]); setAnswer(''); setEvaluation(null) }} className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">Finish Practice</button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {tab === 'analytics' && (
          <section className="rounded-2xl border bg-white p-6">
            <h2 className="flex items-center gap-2 text-xl font-bold"><BarChart3 className="text-indigo-600" /> Learning Analytics</h2>
            {!selectedId ? (
              <p className="mt-6 text-slate-500">Select or upload a document first.</p>
            ) : !progress ? (
              <p className="mt-6 text-slate-500">No analytics available yet.</p>
            ) : (
              <div className="mt-5">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-xl bg-indigo-50 p-5"><p className="text-sm text-slate-500">Attempts</p><p className="mt-2 text-3xl font-bold">{progress.overall.total_attempts}</p></div>
                  <div className="rounded-xl bg-indigo-50 p-5"><p className="text-sm text-slate-500">Average score</p><p className="mt-2 text-3xl font-bold">{progress.overall.average_score}/10</p></div>
                  <div className="rounded-xl bg-indigo-50 p-5"><p className="text-sm text-slate-500">Weak topics</p><p className="mt-2 text-xl font-bold">{progress.weak_topics.length}</p></div>
                </div>

                {progress.topics.length === 0 ? (
                  <p className="mt-6 rounded-xl bg-slate-50 p-5 text-slate-500">Complete practice attempts to build topic performance.</p>
                ) : (
                  <div className="mt-6 space-y-3">
                    {progress.topics.map((topic) => (
                      <div key={topic.topic_id} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold">{topic.name}</p>
                          <span className="text-sm text-slate-500">{topic.learning_status}</span>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full bg-indigo-600" style={{ width: `${topic.performance_percentage}%` }} />
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          Average {topic.average_score.toFixed(1)} · {topic.total_attempts} attempts · {topic.correct_answers} correct · {topic.incorrect_answers} incorrect
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {progress.recent_activity.length > 0 && (
                  <div className="mt-6">
                    <h3 className="font-bold">Recent activity</h3>
                    <div className="mt-3 space-y-2">
                      {progress.recent_activity.map((attempt) => (
                        <div key={attempt.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                          <span className="font-semibold">{attempt.topic_name || 'General'}:</span> {attempt.score}/10
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default App
