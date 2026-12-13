'use client'

import { useState } from 'react'
import { Check, ChevronRight, Globe2, MonitorCog, Moon, ShieldCheck, Trash2 } from 'lucide-react'
import { documentsApi, getApiError } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

export default function SettingsPage() {
  const {
    documents, reloadDocuments, selectedDocumentId, selectDocument,
    language, setLanguage, reducedMotion, setReducedMotion, notify,
  } = useLearning()
  const [busy, setBusy] = useState('')

  const remove = async (document) => {
    if (!window.confirm(`Permanently delete "${document.filename}" and its stored learning history?`)) return
    setBusy(document.id)
    try {
      await documentsApi.remove(document.id)
      if (selectedDocumentId === document.id) selectDocument('')
      await reloadDocuments()
      notify('Document and associated learning history removed.')
    } catch (error) {
      notify(getApiError(error, 'Could not delete the document.'), 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page-stack">
      <PageHeading eyebrow="MAKE YOUR WORKSPACE YOURS" title="Settings" description="Manage your local learning preferences and the materials connected to your study context." />

      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="panel-heading"><div className="heading-with-icon"><span className="mini-icon mini-icon-cyan"><Globe2 size={17} /></span><div><p className="eyebrow">PREFERENCES</p><h3>Workspace preferences</h3></div></div></div>
          <div className="settings-row">
            <div><strong>AI learning language</strong><p>Questions, tutor answers, and answer feedback use this language.</p></div>
            <select className="text-input settings-select" value={language} onChange={(event) => { setLanguage(event.target.value); notify('Language preference saved on this device.') }} aria-label="Interface language">
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
          <div className="settings-row">
            <div><strong>Selected learning material</strong><p>Used as the context for the AI tutor and practice tools.</p></div>
            <select className="text-input settings-select settings-doc-select" value={selectedDocumentId} onChange={(event) => selectDocument(event.target.value)} aria-label="Selected learning material">
              <option value="">No selected document</option>
              {documents.map((document) => <option value={document.id} key={document.id}>{document.filename}</option>)}
            </select>
          </div>
          <div className="settings-row">
            <div><strong>Reduce motion</strong><p>Limit non-essential transitions and animations.</p></div>
            <button type="button" className={`toggle ${reducedMotion ? 'toggle-on' : ''}`} role="switch" aria-checked={reducedMotion} aria-label="Reduce motion" onClick={() => setReducedMotion((value) => !value)}><i /></button>
          </div>
          <p className="settings-local-note"><ShieldCheck size={14} /> Preferences are stored in this browser. The backend currently has no user-preference endpoint.</p>
        </section>

        <section className="panel settings-panel">
          <div className="panel-heading"><div className="heading-with-icon"><span className="mini-icon mini-icon-violet"><MonitorCog size={17} /></span><div><p className="eyebrow">DISPLAY</p><h3>Interface</h3></div></div></div>
          <div className="settings-info-card"><span className="theme-swatch"><Moon size={18} /></span><div><strong>Dark learning workspace</strong><p>Designed for focus with low-glare surfaces and accessible contrast.</p></div><Check size={16} className="text-accent" /></div>
          <div className="settings-info-card"><span className="theme-swatch theme-swatch-cyan"><ShieldCheck size={18} /></span><div><strong>Private by design</strong><p>Gemini credentials remain on the FastAPI backend and are never sent to the browser.</p></div><ChevronRight size={15} className="muted-icon" /></div>
        </section>
      </div>

      <section className="panel settings-panel">
        <div className="panel-heading"><div><p className="eyebrow">DOCUMENT MANAGEMENT</p><h3>Your materials</h3></div><span className="count-pill">{documents.length}</span></div>
        {!documents.length ? <p className="hint-text">No documents are currently saved.</p> : (
          <div className="settings-doc-list">{documents.map((document) => (
            <div className="settings-doc-row" key={document.id}>
              <span className="doc-icon"><MonitorCog size={17} /></span>
              <div><strong>{document.filename}</strong><small>{document.total_pages} pages · {document.total_chunks} indexed chunks · {document.topic_count || 0} topics</small></div>
              <button className="icon-button delete-document" onClick={() => remove(document)} disabled={busy !== ''} aria-label={`Delete ${document.filename}`}>{busy === document.id ? <span className="spinner" /> : <Trash2 size={16} />}</button>
            </div>
          ))}</div>
        )}
      </section>
    </div>
  )
}
