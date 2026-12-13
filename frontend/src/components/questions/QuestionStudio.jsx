'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowRight, BookOpen, Check, CircleHelp, FileText, LoaderCircle, Sparkles } from 'lucide-react'
import { documentsApi, getApiError, learningApi } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

const questionTypes = [
  { id: 'mixed', label: 'Mixed', description: 'A balanced set of question styles', icon: Sparkles },
  { id: 'why', label: 'Why', description: 'Reasoning and cause-and-effect', icon: CircleHelp },
  { id: 'how', label: 'How', description: 'Processes and explanations', icon: ArrowRight },
  { id: 'scenario', label: 'Scenario', description: 'Apply ideas to a new situation', icon: BookOpen },
  { id: 'explain', label: 'Explain', description: 'Teach the concept in your words', icon: FileText },
  { id: 'identify_mistake', label: 'Find the mistake', description: 'Spot and correct a misconception', icon: Check },
  { id: 'application', label: 'Application', description: 'Use knowledge in practice', icon: Sparkles },
]

export default function QuestionStudio() {
  const router = useRouter()
  const { documents, selectedDocument, selectedDocumentId, questions, setQuestions, language, notify } = useLearning()
  const [topics, setTopics] = useState([])
  const [topicId, setTopicId] = useState('')
  const [type, setType] = useState('mixed')
  const [difficulty, setDifficulty] = useState('medium')
  const [count, setCount] = useState(5)
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!selectedDocumentId) {
      setTopics([])
      setTopicId('')
      return () => { active = false }
    }
    setTopicId('')
    setLoadingTopics(true)
    documentsApi.topics(selectedDocumentId)
      .then((result) => { if (active) setTopics(result) })
      .catch((cause) => { if (active) setError(getApiError(cause, 'Could not load document topics.')) })
      .finally(() => { if (active) setLoadingTopics(false) })
    return () => { active = false }
  }, [selectedDocumentId])

  const generate = async () => {
    if (!selectedDocumentId) {
      setError('Choose a study document from the top bar first.')
      return
    }
    setGenerating(true)
    setError('')
    try {
      const generated = await learningApi.generate({
        documentId: selectedDocumentId,
        questionType: type,
        count: Number(count),
        difficulty,
        topicId: topicId || null,
        language,
      })
      setQuestions(generated)
      if (!generated.length) setError('No questions were returned. Try another topic or type.')
      else notify(`${generated.length} source-grounded questions generated.`)
    } catch (cause) {
      const message = getApiError(cause, 'Question generation failed.')
      setError(message)
      notify(message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  const startPractice = () => {
    router.push('/practice')
  }

  return (
    <div className="page-stack">
      <PageHeading eyebrow="BUILD YOUR NEXT STUDY SESSION" title="Question studio" description="Generate concept-first practice from your notes. Every question keeps its document source attached." />

      <div className="studio-grid">
        <section className="panel studio-controls">
          <div className="panel-heading"><div><p className="eyebrow">SESSION SETUP</p><h3>Shape your practice</h3></div><span className="panel-icon"><Sparkles size={17} /></span></div>
          <div className="field-group">
            <label className="field-label" htmlFor="question-topic">Topic</label>
            <select id="question-topic" className="text-input" value={topicId} onChange={(event) => setTopicId(event.target.value)} disabled={!selectedDocumentId || loadingTopics}>
              <option value="">{selectedDocument ? 'All topics in this document' : 'Select a document first'}</option>
              {topics.map((topic) => <option value={topic.id} key={topic.id}>{topic.name}</option>)}
            </select>
            {loadingTopics && <span className="hint-text">Loading topics…</span>}
          </div>
          <div className="field-group">
            <p className="field-label">Question style</p>
            <div className="question-type-grid">
              {questionTypes.map(({ id, label, description, icon: Icon }) => (
                <button key={id} type="button" className={`question-type-card ${type === id ? 'question-type-selected' : ''}`} onClick={() => setType(id)}>
                  <Icon size={16} /><span><strong>{label}</strong><small>{description}</small></span>{type === id && <Check size={14} className="type-check" />}
                </button>
              ))}
            </div>
          </div>
          <div className="studio-select-row">
            <div className="field-group"><label htmlFor="difficulty" className="field-label">Difficulty</label><select id="difficulty" className="text-input" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
            <div className="field-group"><label htmlFor="count" className="field-label">Questions</label><select id="count" className="text-input" value={count} onChange={(event) => setCount(event.target.value)}><option value={3}>3 questions</option><option value={5}>5 questions</option><option value={8}>8 questions</option><option value={10}>10 questions</option></select></div>
          </div>
          <button type="button" className="button button-primary button-wide" onClick={generate} disabled={generating || !documents.length}>
            {generating ? <><LoaderCircle size={16} className="spin" /> Building your session</> : <><Sparkles size={16} /> Generate questions</>}
          </button>
          {!documents.length && <p className="hint-text center-hint">Add a document in Study Materials to get started.</p>}
          {error && <div className="inline-alert" role="alert">{error}</div>}
        </section>

        <section className="panel question-preview">
          <div className="panel-heading"><div><p className="eyebrow">YOUR GENERATED SET</p><h3>{questions.length ? `${questions.length} questions ready` : 'Question preview'}</h3></div><span className="subtle-badge">{selectedDocument?.filename || 'No document selected'}</span></div>
          {!questions.length ? (
            <div className="studio-empty"><div className="empty-icon"><CircleHelp size={22} /></div><h4>Good questions build understanding</h4><p>Choose a topic, style, and difficulty. Questions are generated from retrieved source material, not a sample set.</p><div className="empty-step-row"><span>01 · Select material</span><span>02 · Choose a style</span><span>03 · Start practicing</span></div></div>
          ) : (
            <div className="generated-question-list">
              {questions.map((question, index) => (
                <motion.article key={question.id || `${question.question}-${index}`} className="generated-question-card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.045, 0.25) }}>
                  <div className="question-card-top"><span className="question-number">Q{String(index + 1).padStart(2, '0')}</span><span className="question-type-label">{question.type?.replaceAll('_', ' ')}</span><span className={`difficulty-badge difficulty-${question.difficulty || difficulty}`}>{question.difficulty || difficulty}</span></div>
                  <h4>{question.question}</h4>
                  <div className="question-card-meta"><span><BookOpen size={13} />{topics.find((topic) => topic.id === question.topic_id)?.name || (topicId ? topics.find((topic) => topic.id === topicId)?.name : 'Document topics')}</span><span><FileText size={13} />{question.source_pages?.length ? `Page${question.source_pages.length > 1 ? 's' : ''} ${question.source_pages.join(', ')}` : 'Source attached'}</span></div>
                </motion.article>
              ))}
              <button className="button button-primary button-wide" onClick={startPractice}><CircleHelp size={16} /> Start practice <ArrowRight size={15} /></button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
