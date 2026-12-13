'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpen, Check, FileText, LoaderCircle, Sparkles, Target, X } from 'lucide-react'
import { getApiError, learningApi } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

export default function PracticePage() {
  const { questions, setQuestions, selectedDocumentId, selectedDocument, language, notify } = useLearning()
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const question = questions[index]

  const submit = async () => {
    if (!question || !answer.trim() || !selectedDocumentId) return
    setSubmitting(true)
    setError('')
    try {
      const evaluation = await learningApi.evaluate({
        documentId: selectedDocumentId,
        question: question.question,
        answer: answer.trim(),
        questionId: question.id,
        topicId: question.topic_id,
        language,
      })
      setResult(evaluation)
      notify('Your response and score have been saved.')
    } catch (cause) {
      const message = getApiError(cause, 'Could not evaluate this answer.')
      setError(message)
      notify(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const next = () => {
    setIndex((current) => current + 1)
    setAnswer('')
    setResult(null)
    setError('')
  }

  const finish = () => {
    setQuestions([])
    setIndex(0)
    setAnswer('')
    setResult(null)
  }

  return (
    <div className="page-stack">
      <PageHeading eyebrow="FOCUSED, SOURCE-GROUNDED PRACTICE" title="Practice arena" description="Work through one question at a time. Your answer is evaluated against the material and saved to your learning record." />

      {!selectedDocumentId ? (
        <section className="panel practice-empty"><div className="empty-icon"><BookOpen size={22} /></div><h3>Select a study document</h3><p>Choose your learning context from the top bar before starting a practice session.</p></section>
      ) : !question ? (
        <section className="panel practice-empty">
          <div className="empty-icon"><Target size={23} /></div>
          <p className="eyebrow">READY WHEN YOU ARE</p>
          <h3>Your next insight starts with a question.</h3>
          <p>{selectedDocument ? `Create a session grounded in ${selectedDocument.filename}.` : 'Generate a session from your selected study material.'} Your evaluation and topic progress will be saved.</p>
          <Link className="button button-primary" href="/questions"><Sparkles size={16} /> Open question studio <ArrowRight size={15} /></Link>
        </section>
      ) : (
        <div className="practice-layout">
          <section className="panel practice-main">
            <div className="practice-progress-top"><div><p className="eyebrow">PRACTICE SESSION</p><h3>{selectedDocument?.filename || 'Selected material'}</h3></div><span className="practice-count">{String(index + 1).padStart(2, '0')} <i>/</i> {String(questions.length).padStart(2, '0')}</span></div>
            <div className="practice-progress-track"><motion.div className="practice-progress-fill" initial={false} animate={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>
            <AnimatePresence mode="wait">
              <motion.div key={question.id || index} className="active-question" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.18 }}>
                <div className="question-card-top"><span className="question-number">QUESTION {String(index + 1).padStart(2, '0')}</span><span className={`difficulty-badge difficulty-${question.difficulty || 'medium'}`}>{question.difficulty || 'medium'}</span><span className="question-type-label">{question.type?.replaceAll('_', ' ')}</span></div>
                <h2>{question.question}</h2>
                <p className="practice-topic-label"><BookOpen size={14} /> {question.topic_name || 'From your selected material'}</p>
              </motion.div>
            </AnimatePresence>

            <label className="field-label" htmlFor="practice-answer">Your answer</label>
            <textarea id="practice-answer" className="text-input practice-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your thinking in your own words…" disabled={!!result || submitting} />
            {error && <div className="inline-alert" role="alert">{error}</div>}
            {!result && <button className="button button-primary button-wide submit-answer" onClick={submit} disabled={!answer.trim() || submitting}>{submitting ? <><LoaderCircle size={16} className="spin" /> Evaluating against your material</> : <><Check size={16} /> Submit answer</>}</button>}

            {result && (
              <motion.section className="evaluation-panel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <div className="evaluation-heading">
                  <div className="score-ring" style={{ '--score-angle': `${(Number(result.score) / 10) * 360}deg` }}><div><strong>{result.score}</strong><span>/10</span></div></div>
                  <div><p className="eyebrow">YOUR RESULT</p><h3>{result.needs_more_context ? 'Not enough evidence' : Number(result.score) >= 8 ? 'Strong understanding' : Number(result.score) >= 5 ? 'Good progress' : 'A chance to strengthen'}</h3><p>{result.confidence_level ? `Evaluation confidence: ${result.confidence_level}` : 'Score based on your source material'}</p></div>
                </div>
                {result.needs_more_context && <div className="context-warning">The material does not contain enough evidence for a reliable score. This attempt was saved with low confidence.</div>}
                <div className="evaluation-points">
                  <div className="evaluation-point evaluation-correct"><h4><Check size={15} /> What you got right</h4>{result.correct_points?.length ? <ul>{result.correct_points.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}</ul> : <p>No supported correct points identified.</p>}</div>
                  <div className="evaluation-point evaluation-missing"><h4><X size={15} /> Concepts to revisit</h4>{result.missing_points?.length ? <ul>{result.missing_points.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}</ul> : <p>No key concepts were identified as missing.</p>}</div>
                </div>
                <div className="evaluation-explanation"><h4>Explanation</h4><p>{result.explanation}</p><h4>Next step</h4><p>{result.improvement_tip}</p></div>
                {result.source_pages?.length > 0 && <p className="citation-line"><FileText size={14} /> Source pages: {result.source_pages.join(', ')}</p>}
                <div className="practice-next-row">{index < questions.length - 1 ? <button className="button button-primary" onClick={next}>Next question <ArrowRight size={15} /></button> : <button className="button button-primary" onClick={finish}>Finish session <Check size={15} /></button>}<Link className="text-link" href="/analytics">View saved progress <ArrowRight size={14} /></Link></div>
              </motion.section>
            )}
          </section>
          <aside className="practice-side">
            <section className="panel practice-hint">
              <span className="mini-icon mini-icon-violet"><Sparkles size={17} /></span>
              <p className="eyebrow">THINK IT THROUGH</p>
              <h3>Explain, don’t memorize.</h3>
              <p>Use your own words. Equivalent explanations count; unsupported claims do not earn credit.</p>
            </section>
            <section className="panel session-sources">
              <p className="eyebrow">SOURCE REFERENCES</p>
              {question.source_pages?.length ? <div className="topic-chip-list">{question.source_pages.map((page) => <span className="topic-chip" key={page}><FileText size={12} /> Page {page}</span>)}</div> : <p className="hint-text">The generated question is tied to retrieved document evidence.</p>}
            </section>
            <button type="button" className="text-link exit-session" onClick={finish}><ArrowLeft size={14} /> End this session</button>
          </aside>
        </div>
      )}
    </div>
  )
}
