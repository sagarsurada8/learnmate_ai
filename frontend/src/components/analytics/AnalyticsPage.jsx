'use client'

import { useEffect, useMemo, useState } from 'react'
import { Activity, BarChart3, BookOpen, FileQuestion, Target, Trophy } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { getApiError, learningApi } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

const CHART_TOOLTIP = {
  background: '#171a26',
  border: '1px solid rgba(255,255,255,.1)',
  borderRadius: 12,
  color: '#f5f5fa',
}

function sevenDayActivity(attempts) {
  const today = new Date()
  const totals = new Map()
  attempts.forEach((attempt) => {
    const date = new Date(attempt.attempted_at)
    if (!Number.isNaN(date.valueOf())) {
      const key = date.toLocaleDateString('en-CA')
      totals.set(key, (totals.get(key) || 0) + 1)
    }
  })
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - 6 + index)
    return {
      day: date.toLocaleDateString(undefined, { weekday: 'short' }),
      attempts: totals.get(date.toLocaleDateString('en-CA')) || 0,
    }
  })
}

export default function AnalyticsPage() {
  const { documents, selectedDocument, selectedDocumentId } = useLearning()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const scope = selectedDocumentId
      ? documents.filter((document) => document.id === selectedDocumentId)
      : documents
    if (!scope.length) {
      setReports([])
      return () => { active = false }
    }
    setLoading(true)
    Promise.all(scope.map(async (document) => ({
      document,
      progress: await learningApi.progress(document.id),
    })))
      .then((result) => { if (active) { setReports(result); setError('') } })
      .catch((cause) => { if (active) setError(getApiError(cause, 'Could not load learning analytics.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [documents, selectedDocumentId])

  const metrics = useMemo(() => {
    const progressTopics = reports.flatMap(({ document, progress }) => (progress.topics || []).map((topic) => ({ ...topic, documentName: document.filename })))
    const activity = reports.flatMap(({ progress }) => progress.recent_activity || [])
    const total = reports.reduce((sum, { progress }) => sum + Number(progress.overall?.total_attempts || 0), 0)
    const weightedScore = reports.reduce((sum, { progress }) => sum + Number(progress.overall?.average_score || 0) * Number(progress.overall?.total_attempts || 0), 0)
    const correct = progressTopics.reduce((sum, topic) => sum + Number(topic.correct_answers || 0), 0)
    const attemptsFromTopics = progressTopics.reduce((sum, topic) => sum + Number(topic.total_attempts || 0), 0)
    const distribution = [
      { range: '0–2', count: 0 },
      { range: '3–4', count: 0 },
      { range: '5–6', count: 0 },
      { range: '7–8', count: 0 },
      { range: '9–10', count: 0 },
    ]
    activity.forEach(({ score }) => {
      const value = Number(score)
      const bucket = value <= 2 ? 0 : value <= 4 ? 1 : value <= 6 ? 2 : value <= 8 ? 3 : 4
      distribution[bucket].count += 1
    })
    return {
      topics: progressTopics,
      activity,
      total,
      average: total ? weightedScore / total : 0,
      accuracy: attemptsFromTopics ? (correct / attemptsFromTopics) * 100 : 0,
      strong: progressTopics.filter((topic) => topic.learning_status === 'Strong').length,
      weak: progressTopics.filter((topic) => topic.learning_status === 'Weak').length,
      distribution,
    }
  }, [reports])

  const topicChart = metrics.topics
    .slice()
    .sort((a, b) => Number(a.average_score) - Number(b.average_score))
    .slice(0, 10)
    .map((topic) => ({ ...topic, label: topic.documentName ? `${topic.name} · ${topic.documentName}` : topic.name }))
  const activityChart = useMemo(() => sevenDayActivity(metrics.activity), [metrics.activity])
  const topicMix = [
    { name: 'Strong', value: metrics.strong, color: '#42d9ff' },
    { name: 'Needs practice', value: metrics.topics.filter((topic) => topic.learning_status === 'Needs Practice').length, color: '#a78bfa' },
    { name: 'Weak', value: metrics.weak, color: '#ff8b8b' },
  ].filter((item) => item.value > 0)

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MEASURE WHAT YOU LEARN" title="Learning analytics" description={selectedDocument ? `Evidence from saved attempts in ${selectedDocument.filename}.` : 'An overview of saved attempts across your study materials.'} />

      {error && <div className="inline-alert" role="alert">{error}</div>}
      {!documents.length ? (
        <section className="panel practice-empty"><div className="empty-icon"><BarChart3 size={22} /></div><h3>No learning data yet</h3><p>Your charts use actual saved answer attempts. Upload a document and complete a practice session to begin.</p></section>
      ) : (
        <>
          <section className="analytics-stat-grid">
            <div className="analytics-stat-card"><span className="analytics-stat-icon"><FileQuestion size={17} /></span><div><span>Questions attempted</span><strong>{loading ? '—' : metrics.total}</strong></div></div>
            <div className="analytics-stat-card"><span className="analytics-stat-icon"><Target size={17} /></span><div><span>Average score</span><strong>{loading ? '—' : `${metrics.average.toFixed(1)}/10`}</strong></div></div>
            <div className="analytics-stat-card"><span className="analytics-stat-icon"><Activity size={17} /></span><div><span>Accuracy</span><strong>{loading ? '—' : `${metrics.accuracy.toFixed(0)}%`}</strong></div></div>
            <div className="analytics-stat-card"><span className="analytics-stat-icon"><Trophy size={17} /></span><div><span>Strong / weak topics</span><strong>{loading ? '—' : `${metrics.strong} / ${metrics.weak}`}</strong></div></div>
          </section>

          {loading ? <div className="loading-panel"><span className="spinner" /> Loading analytics from saved progress…</div> : metrics.total === 0 ? (
            <section className="panel library-empty-state"><div className="empty-icon"><Activity size={21} /></div><h3>Charts will appear after your first attempt</h3><p>No sample scores are shown. Complete a practice question to see your real progress.</p></section>
          ) : (
            <>
              <section className="analytics-chart-grid">
                <article className="panel chart-panel chart-wide">
                  <div className="panel-heading"><div><p className="eyebrow">RECENT SAVED ATTEMPTS</p><h3>Weekly learning activity</h3></div><span className="panel-icon"><Activity size={16} /></span></div>
                  <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><LineChart data={activityChart} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}><CartesianGrid stroke="rgba(255,255,255,.055)" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 11 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 11 }} /><Tooltip contentStyle={CHART_TOOLTIP} /><Line type="monotone" dataKey="attempts" name="Saved attempts" stroke="#9b7bff" strokeWidth={2.5} dot={{ fill: '#42d9ff', strokeWidth: 0, r: 3.5 }} /></LineChart></ResponsiveContainer></div>
                  <p className="chart-footnote">The backend exposes up to 20 recent attempts per document; dates without returned attempts display zero.</p>
                </article>
                <article className="panel chart-panel">
                  <div className="panel-heading"><div><p className="eyebrow">TOPIC MASTERY</p><h3>Strong vs. developing</h3></div><span className="panel-icon"><Target size={16} /></span></div>
                  {topicMix.length ? <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={topicMix} dataKey="value" nameKey="name" innerRadius={55} outerRadius={83} paddingAngle={5} stroke="none">{topicMix.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={CHART_TOOLTIP} /></PieChart></ResponsiveContainer></div> : <div className="chart-empty compact"><p>Topics are grouped after saved attempts.</p></div>}
                  <div className="chart-legend">{topicMix.map((item) => <span key={item.name}><i style={{ backgroundColor: item.color }} />{item.name}<b>{item.value}</b></span>)}</div>
                </article>
              </section>

              <section className="analytics-chart-grid">
                <article className="panel chart-panel chart-wide">
                  <div className="panel-heading"><div><p className="eyebrow">SCORES BY TOPIC</p><h3>Topic performance</h3></div><span className="panel-icon"><BookOpen size={16} /></span></div>
                  {topicChart.length ? <div className="chart-wrap chart-tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={topicChart} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 12 }}><CartesianGrid stroke="rgba(255,255,255,.055)" horizontal={false} /><XAxis type="number" domain={[0, 10]} axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 11 }} /><YAxis type="category" dataKey="label" width={120} axisLine={false} tickLine={false} tick={{ fill: '#aaacbb', fontSize: 10 }} /><Tooltip contentStyle={CHART_TOOLTIP} /><Bar dataKey="average_score" name="Average score" radius={[0, 6, 6, 0]}>{topicChart.map((topic) => <Cell key={topic.topic_id} fill={topic.learning_status === 'Weak' ? '#ff8b8b' : topic.learning_status === 'Strong' ? '#42d9ff' : '#9b7bff'} />)}</Bar></BarChart></ResponsiveContainer></div> : <div className="chart-empty compact"><p>Topic scores will appear after an attempt.</p></div>}
                </article>
                <article className="panel chart-panel">
                  <div className="panel-heading"><div><p className="eyebrow">SCORE DISTRIBUTION</p><h3>Recent scores</h3></div><span className="panel-icon"><BarChart3 size={16} /></span></div>
                  <div className="chart-wrap chart-medium"><ResponsiveContainer width="100%" height="100%"><BarChart data={metrics.distribution} margin={{ top: 12, right: 8, bottom: 0, left: -22 }}><CartesianGrid stroke="rgba(255,255,255,.055)" vertical={false} /><XAxis dataKey="range" axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 10 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#85889b', fontSize: 10 }} /><Tooltip contentStyle={CHART_TOOLTIP} /><Bar dataKey="count" name="Attempts" fill="#8b6cff" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div>
                  <p className="chart-footnote">Based on recent attempts returned by the progress API.</p>
                </article>
              </section>
            </>
          )}

          {!!metrics.activity.length && (
            <section className="panel recent-panel"><div className="panel-heading"><div><p className="eyebrow">LATEST RECORDS</p><h3>Recent learning activity</h3></div><span className="panel-icon"><Activity size={16} /></span></div><div className="activity-table">{metrics.activity.slice(0, 10).map((attempt) => <div className="activity-row" key={attempt.id}><span className="activity-row-topic">{attempt.topic_name || 'General topic'}</span><span>{new Date(attempt.attempted_at).toLocaleString()}</span><strong>{Number(attempt.score).toFixed(1)} / 10</strong></div>)}</div></section>
          )}
        </>
      )}
      {!selectedDocumentId && documents.length > 0 && <p className="chart-footnote">Showing all uploaded documents. Select one from the top bar to filter analytics.</p>}
    </div>
  )
}
