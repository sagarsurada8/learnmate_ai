'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Activity, ArrowRight, BookOpen, BrainCircuit, CircleHelp, FileStack, Flame,
  Plus, Sparkles, Target, Trophy,
} from 'lucide-react'
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { learningApi, getApiError } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'
import AnimatedStat from '../ui/AnimatedStat'
import HeroScene from '../three/HeroScene'

function buildWeekActivity(activity) {
  const today = new Date()
  const counts = new Map()
  for (const attempt of activity) {
    const date = new Date(attempt.attempted_at)
    if (!Number.isNaN(date.valueOf())) {
      const key = date.toLocaleDateString('en-CA')
      counts.set(key, (counts.get(key) || 0) + 1)
    }
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (6 - index))
    const key = date.toLocaleDateString('en-CA')
    return { day: date.toLocaleDateString('en-US', { weekday: 'short' }), attempts: counts.get(key) || 0 }
  })
}

export default function DashboardHome() {
  const { documents, selectedDocumentId, selectDocument, notify } = useLearning()
  const [summary, setSummary] = useState({ attempts: 0, average: 0, strong: [], weak: [], progress: 0, activity: [] })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadSummary() {
      setLoading(true)
      try {
        const reports = await Promise.all(documents.map(async (document) => ({
          progress: await learningApi.progress(document.id),
        })))
        if (!active) return
        const topicRows = reports.flatMap((report) => report.progress.topics || [])
        const attempts = reports.reduce((sum, report) => sum + (report.progress.overall?.total_attempts || 0), 0)
        const weighted = reports.reduce((sum, report) => sum + (report.progress.overall?.average_score || 0) * (report.progress.overall?.total_attempts || 0), 0)
        const activity = reports.flatMap((report) => report.progress.recent_activity || [])
        setSummary({
          attempts,
          average: attempts ? weighted / attempts : 0,
          strong: topicRows.filter((topic) => topic.learning_status === 'Strong'),
          weak: topicRows.filter((topic) => topic.learning_status === 'Weak'),
          progress: topicRows.length ? topicRows.reduce((sum, topic) => sum + Number(topic.performance_percentage || 0), 0) / topicRows.length : 0,
          activity,
        })
      } catch (error) {
        if (active) notify(getApiError(error, 'Could not load learning statistics.'), 'error')
      } finally {
        if (active) setLoading(false)
      }
    }
    if (documents.length) loadSummary()
    else {
      setSummary({ attempts: 0, average: 0, strong: [], weak: [], progress: 0, activity: [] })
      setLoading(false)
    }
    return () => { active = false }
  }, [documents, notify])

  const activityChart = useMemo(() => buildWeekActivity(summary.activity), [summary.activity])
  const recentDocuments = documents.slice(0, 4)

  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR LEARNING WORKSPACE" title="Welcome back, Learner" description="Your personal AI learning workspace. Small steps today, stronger understanding tomorrow." />

      <section className="hero-panel">
        <div className="hero-glow" />
        <div className="hero-copy">
          <div className="hero-kicker"><span className="pulse-dot" /> YOUR STUDY SPACE, REIMAGINED</div>
          <h2>Turn what you study<br />into what you <em>know.</em></h2>
          <p>Ask deeper questions, practice the hard parts, and build knowledge that lasts — grounded in your own materials.</p>
          <div className="hero-actions">
            <Link href="/materials" className="button button-primary"><Plus size={17} /> Add study material</Link>
            <Link href="/tutor" className="button button-quiet"><BrainCircuit size={17} /> Ask your tutor <ArrowRight size={15} /></Link>
            <Link href="/questions" className="button button-quiet"><Sparkles size={16} /> Generate questions</Link>
            <Link href="/practice" className="button button-quiet"><CircleHelp size={16} /> Continue learning</Link>
          </div>
        </div>
        <HeroScene />
        <div className="hero-bottom-note"><Sparkles size={14} /> Personal learning, powered by your library</div>
      </section>

      <div className="section-title-row">
        <div><p className="eyebrow">YOUR PROGRESS</p><h3>Learning at a glance</h3></div>
        {loading && <span className="loading-label"><i className="spinner" /> Syncing saved progress</span>}
      </div>
      <section className="stats-grid">
        <AnimatedStat label="Study materials" value={documents.length} icon={FileStack} detail="In your knowledge library" />
        <AnimatedStat label="Questions attempted" value={summary.attempts} icon={Activity} detail="Saved learning attempts" />
        <AnimatedStat label="Average score" value={summary.average} suffix="/10" icon={Target} detail="Across all saved attempts" />
        <AnimatedStat label="Strong topics" value={summary.strong.length} icon={Trophy} detail="Based on topic progress" />
        <AnimatedStat label="Weak topics" value={summary.weak.length} icon={Flame} detail="Two or more attempts required" />
        <AnimatedStat label="Learning progress" value={summary.progress} suffix="%" icon={Sparkles} detail="Average topic performance" />
      </section>

      <section className="dashboard-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">LAST 7 DAYS</p><h3>Learning activity</h3></div>
            <span className="panel-icon"><Activity size={17} /></span>
          </div>
          {summary.activity.length ? (
            <div className="chart-wrap chart-week">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activityChart} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.055)" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 11 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#171a26', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, color: '#f5f5fa' }} />
                  <Line type="monotone" dataKey="attempts" name="Saved attempts" stroke="#9b7bff" strokeWidth={2.5} dot={{ fill: '#42d9ff', strokeWidth: 0, r: 3.5 }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="chart-empty"><Activity size={22} /><p>Your saved attempts will appear here.</p><Link href="/practice">Start a practice session <ArrowRight size={14} /></Link></div>
          )}
          <p className="chart-footnote">Shows attempts available in recent saved activity from your documents.</p>
        </article>

        <article className="panel topic-summary">
          <div className="panel-heading">
            <div><p className="eyebrow">MOMENTUM</p><h3>Topics to know</h3></div>
            <Link href="/weak-topics" className="text-link">View all <ArrowRight size={14} /></Link>
          </div>
          {!summary.strong.length && !summary.weak.length ? (
            <div className="chart-empty compact"><Target size={22} /><p>Practice a topic twice to see your progress here.</p></div>
          ) : (
            <>
              {summary.strong.slice(0, 3).map((topic) => (
                <div className="topic-line" key={`strong-${topic.topic_id}`}><span className="topic-dot topic-dot-strong" /><span>{topic.name}</span><b>{Number(topic.average_score).toFixed(1)}<small>/10</small></b></div>
              ))}
              {summary.weak.slice(0, 3).map((topic) => (
                <div className="topic-line" key={`weak-${topic.topic_id}`}><span className="topic-dot topic-dot-weak" /><span>{topic.name}</span><b>{Number(topic.average_score).toFixed(1)}<small>/10</small></b></div>
              ))}
            </>
          )}
          <Link href="/analytics" className="panel-footer-link">Explore your analytics <ArrowRight size={14} /></Link>
        </article>
      </section>

      <section className="panel recent-panel">
        <div className="panel-heading">
          <div><p className="eyebrow">KNOWLEDGE LIBRARY</p><h3>Recent study materials</h3></div>
          <Link href="/materials" className="text-link">Open library <ArrowRight size={14} /></Link>
        </div>
        {recentDocuments.length ? (
          <div className="recent-doc-grid">
            {recentDocuments.map((document) => (
              <button
                type="button"
                className={`recent-doc-card ${selectedDocumentId === document.id ? 'recent-doc-selected' : ''}`}
                key={document.id}
                onClick={() => { selectDocument(document.id); notify(`${document.filename} is now your selected study context.`) }}
              >
                <span className="doc-icon"><BookOpen size={18} /></span>
                <span className="recent-doc-info"><strong>{document.filename}</strong><small>{document.file_type?.toUpperCase()} · {document.total_pages} pages · {document.total_chunks} indexed chunks</small></span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        ) : (
          <div className="library-empty"><div className="empty-icon"><FileStack size={21} /></div><div><strong>Your library starts here</strong><p>Upload a PDF or paste notes to get a tutor grounded in your course material.</p></div><Link href="/materials" className="button button-secondary">Add material <ArrowRight size={15} /></Link></div>
        )}
      </section>
    </div>
  )
}
