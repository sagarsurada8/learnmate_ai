'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { BookOpen, Flame, LoaderCircle, Sparkles, Target, Trophy } from 'lucide-react'
import { getApiError, learningApi } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

const states = [
  { name: 'Weak', icon: Flame, className: 'status-weak', description: 'Needs a fresh look and more practice.' },
  { name: 'Needs Practice', icon: Target, className: 'status-practice', description: 'Keep revisiting to build confidence.' },
  { name: 'Strong', icon: Trophy, className: 'status-strong', description: 'Your saved answers show strong recall.' },
]

export default function WeakTopicsPage() {
  const router = useRouter()
  const { documents, selectedDocumentId, selectedDocument, questions, setQuestions, language, notify } = useLearning()
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(false)
  const [activeTopic, setActiveTopic] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!selectedDocumentId) {
      setTopics([])
      return () => { active = false }
    }
    setLoading(true)
    learningApi.progress(selectedDocumentId)
      .then((result) => { if (active) setTopics(result.topics || []) })
      .catch((cause) => { if (active) setError(getApiError(cause, 'Could not load topic progress.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selectedDocumentId, questions])

  const practise = async (topic) => {
    setActiveTopic(topic.topic_id)
    setError('')
    try {
      let generated
      if (topic.learning_status === 'Weak') {
        generated = await learningApi.practiceWeakTopics({
          documentId: selectedDocumentId,
          topicIds: [topic.topic_id],
          count: 5,
          language,
        })
      } else {
        generated = await learningApi.generate({
          documentId: selectedDocumentId,
          topicId: topic.topic_id,
          questionType: 'mixed',
          count: 5,
          difficulty: 'medium',
          language,
        })
      }
      setQuestions(generated)
      notify(`Practice set created for ${topic.name}.`)
      router.push('/practice')
    } catch (cause) {
      const message = getApiError(cause, `Could not create practice for ${topic.name}.`)
      setError(message)
      notify(message, 'error')
    } finally {
      setActiveTopic('')
    }
  }

  const average = topics.length ? topics.reduce((sum, topic) => sum + Number(topic.average_score || 0), 0) / topics.length : 0

  return (
    <div className="page-stack">
      <PageHeading eyebrow="PERSONALIZED REVIEW" title="Your learning gaps" description="Focus your next study session where it will help most. Topic status is calculated from saved answer attempts." />

      {!documents.length ? (
        <section className="panel practice-empty"><div className="empty-icon"><BookOpen size={22} /></div><h3>No study material yet</h3><p>Upload a document and complete practice attempts to build your topic map.</p></section>
      ) : !selectedDocumentId ? (
        <section className="panel practice-empty"><div className="empty-icon"><Target size={22} /></div><h3>Select a study document</h3><p>Use the document selector in the top bar to see its topic progress.</p></section>
      ) : (
        <>
          <section className="weak-overview">
            <div className="panel weak-overview-copy"><span className="mini-icon mini-icon-violet"><Target size={18} /></span><p className="eyebrow">CURRENT STUDY CONTEXT</p><h3>{selectedDocument?.filename}</h3><p>At least two attempts are required before a low-scoring topic is marked weak.</p></div>
            <div className="weak-overview-stats">
              <div className="panel"><span>Total tracked topics</span><strong>{topics.length}</strong></div>
              <div className="panel"><span>Average topic score</span><strong>{average.toFixed(1)}<small>/10</small></strong></div>
              <div className="panel"><span>Weak topics</span><strong className="text-warning">{topics.filter((topic) => topic.learning_status === 'Weak').length}</strong></div>
            </div>
          </section>
          {error && <div className="inline-alert" role="alert">{error}</div>}
          {loading ? <div className="loading-panel"><LoaderCircle className="spin" size={18} /> Loading saved topic progress…</div> : !topics.length ? (
            <section className="panel library-empty-state"><div className="empty-icon"><Sparkles size={21} /></div><h3>Your topic map is taking shape</h3><p>Generate and submit answers in Practice Arena. Progress here comes only from saved attempts.</p></section>
          ) : (
            <div className="topic-status-grid">
              {states.map(({ name, icon: Icon, className, description }) => {
                const list = topics.filter((topic) => topic.learning_status === name)
                return (
                  <section className="topic-status-column" key={name}>
                    <div className="topic-status-heading"><span className={`status-icon ${className}`}><Icon size={16} /></span><div><h3>{name === 'Needs Practice' ? 'Needs practice' : `${name} topics`}</h3><p>{description}</p></div><span className="count-pill">{list.length}</span></div>
                    {!list.length ? <div className="topic-column-empty">No topics in this group yet.</div> : list.map((topic) => (
                      <motion.article key={topic.topic_id} className="topic-performance-card" whileHover={{ y: -2 }}>
                        <div className="topic-performance-top"><strong>{topic.name}</strong><span className="topic-score">{Number(topic.average_score).toFixed(1)}<small>/10</small></span></div>
                        <div className="topic-progress-track"><motion.div className={`topic-progress-fill ${className}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Number(topic.performance_percentage || 0))}%` }} transition={{ duration: 0.6 }} /></div>
                        <div className="topic-performance-meta"><span>{topic.total_attempts} saved {topic.total_attempts === 1 ? 'attempt' : 'attempts'}</span><span>{topic.correct_answers} strong · {topic.incorrect_answers} low scores</span></div>
                        <button className={`button ${topic.learning_status === 'Weak' ? 'button-primary' : 'button-quiet'} button-small`} onClick={() => practise(topic)} disabled={activeTopic !== ''}>
                          {activeTopic === topic.topic_id ? <><LoaderCircle size={14} className="spin" /> Preparing</> : <><Sparkles size={14} /> Practice this topic</>}
                        </button>
                      </motion.article>
                    ))}
                  </section>
                )
              })}
            </div>
          )}
          <div className="topic-footnote"><Flame size={14} /> Weak = average below 5 after at least two attempts · Needs Practice = average 5–7 · Strong = above 7</div>
        </>
      )}
    </div>
  )
}
