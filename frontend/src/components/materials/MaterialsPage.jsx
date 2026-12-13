'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Check, ChevronRight, Clock3, FileText, FileUp, LoaderCircle,
  Search, Trash2, UploadCloud, X,
} from 'lucide-react'
import { documentsApi, getApiError } from '../../services/api'
import { useLearning } from '../../app/providers/LearningProvider'
import PageHeading from '../ui/PageHeading'

const MAX_FILE_BYTES = 10 * 1024 * 1024

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? 'Date unavailable' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function MaterialsPage() {
  const {
    documents, reloadDocuments, selectedDocumentId, selectedDocument,
    selectDocument, searchQuery, notify,
  } = useLearning()
  const [file, setFile] = useState(null)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [details, setDetails] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    let active = true
    if (!selectedDocumentId) {
      setDetails(null)
      return () => { active = false }
    }
    setDetailLoading(true)
    documentsApi.detail(selectedDocumentId)
      .then((result) => { if (active) setDetails(result) })
      .catch((cause) => { if (active) setError(getApiError(cause, 'Could not load document details.')) })
      .finally(() => { if (active) setDetailLoading(false) })
    return () => { active = false }
  }, [selectedDocumentId])

  const chooseFile = (candidate) => {
    setError('')
    if (!candidate) return
    if (!candidate.name.toLowerCase().endsWith('.pdf') || (candidate.type && candidate.type !== 'application/pdf')) {
      setFile(null)
      setError('Choose a PDF file.')
      return
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFile(null)
      setError('PDFs must be 10 MB or smaller.')
      return
    }
    setFile(candidate)
  }

  const upload = async () => {
    if (!file) return
    setBusy('upload')
    setError('')
    try {
      const result = await documentsApi.upload(file)
      await reloadDocuments()
      selectDocument(result.document_id)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      notify(result.message || 'Study material processed.')
    } catch (cause) {
      const message = getApiError(cause, 'PDF upload failed.')
      setError(message)
      notify(message, 'error')
    } finally {
      setBusy('')
    }
  }

  const saveNotes = async () => {
    if (notes.trim().length < 20) {
      setError('Add at least 20 characters of study notes.')
      return
    }
    setBusy('notes')
    setError('')
    try {
      const result = await documentsApi.saveText(title.trim() || 'Pasted study notes', notes.trim())
      await reloadDocuments()
      selectDocument(result.document_id)
      setNotes('')
      notify('Notes added to your knowledge library.')
    } catch (cause) {
      const message = getApiError(cause, 'Could not save your notes.')
      setError(message)
      notify(message, 'error')
    } finally {
      setBusy('')
    }
  }

  const remove = async (document) => {
    if (!window.confirm(`Delete "${document.filename}" and its learning history? This cannot be undone.`)) return
    setBusy(`delete-${document.id}`)
    try {
      await documentsApi.remove(document.id)
      if (selectedDocumentId === document.id) {
        selectDocument('')
        setDetails(null)
      }
      await reloadDocuments()
      notify('Material and related progress deleted.')
    } catch (cause) {
      const message = getApiError(cause, 'Could not delete the document.')
      setError(message)
      notify(message, 'error')
    } finally {
      setBusy('')
    }
  }

  const filteredDocuments = documents.filter((document) =>
    document.filename.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  return (
    <div className="page-stack">
      <PageHeading eyebrow="YOUR KNOWLEDGE LIBRARY" title="Study materials" description="Bring your course notes and readings together. LearnMate will turn them into a searchable, source-grounded study space." />

      <div className="materials-layout">
        <div className="materials-primary">
          <section
            className={`upload-zone ${dragging ? 'upload-zone-active' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              chooseFile(event.dataTransfer.files?.[0])
            }}
          >
            <div className="upload-visual"><UploadCloud size={25} /></div>
            <p className="eyebrow">PDF KNOWLEDGE INGESTION</p>
            <h3>Drop your study material here</h3>
            <p className="muted-copy">PDF files, up to 10 MB. Text is extracted page by page and indexed for your tutor.</p>
            <input ref={inputRef} id="pdf-input" type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(event) => chooseFile(event.target.files?.[0])} />
            <label htmlFor="pdf-input" className="button button-secondary browse-button"><FileUp size={16} /> Browse files</label>
            <span className="upload-footnote">PDF only · Maximum size 10 MB</span>
          </section>

          {file && (
            <motion.div className="selected-file panel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <span className="doc-icon"><FileText size={19} /></span>
              <div className="selected-file-copy"><strong>{file.name}</strong><small>{(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to process</small></div>
              <button className="icon-button" onClick={() => setFile(null)} aria-label="Remove selected PDF"><X size={17} /></button>
              <button className="button button-primary" disabled={!!busy} onClick={upload}>
                {busy === 'upload' ? <><LoaderCircle className="spin" size={16} /> Processing</> : <><SparkleIcon /> Process PDF</>}
              </button>
            </motion.div>
          )}

          <section className="panel notes-panel">
            <div className="panel-heading">
              <div className="heading-with-icon"><span className="mini-icon mini-icon-cyan"><FileText size={17} /></span><div><p className="eyebrow">QUICK CAPTURE</p><h3>Paste your study notes</h3></div></div>
              <span className="subtle-badge">Plain text</span>
            </div>
            <label className="field-label" htmlFor="notes-title">Document title</label>
            <input id="notes-title" className="text-input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} placeholder="e.g. Biology — Cell division" />
            <div className="field-label-row"><label className="field-label" htmlFor="notes-content">Study notes</label><span className="character-count">{notes.length.toLocaleString()} / 500,000</span></div>
            <textarea id="notes-content" className="text-input notes-textarea" value={notes} onChange={(event) => setNotes(event.target.value.slice(0, 500000))} placeholder="Paste definitions, class notes, or a study guide..." />
            <div className="notes-footer"><span className="hint-text">{notes.trim().length < 20 ? `${20 - notes.trim().length} more characters required` : 'Ready to add to your library'}</span><button className="button button-secondary" disabled={busy !== '' || notes.trim().length < 20} onClick={saveNotes}>{busy === 'notes' ? <><LoaderCircle className="spin" size={16} /> Saving</> : <><Check size={16} /> Add notes</>}</button></div>
          </section>

          {error && <div className="inline-alert" role="alert"><span>{error}</span><button className="icon-button" onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}

          <section className="library-section">
            <div className="section-title-row">
              <div><p className="eyebrow">SAVED TO YOUR WORKSPACE</p><h3>Document library <span className="count-pill">{documents.length}</span></h3></div>
              <div className="library-search"><Search size={15} /><input value={searchQuery} readOnly placeholder="Search from top bar" aria-label="Library search" /></div>
            </div>
            {!filteredDocuments.length ? (
              <div className="panel library-empty-state"><div className="empty-icon"><FileStackIcon /></div><h4>{documents.length ? 'No matching materials' : 'Your library is ready when you are'}</h4><p>{documents.length ? 'Try another search term.' : 'Upload a PDF or paste notes above to begin.'}</p></div>
            ) : (
              <div className="document-list">
                {filteredDocuments.map((document) => (
                  <motion.article key={document.id} className={`document-card ${selectedDocumentId === document.id ? 'document-card-active' : ''}`} whileHover={{ y: -2 }} transition={{ duration: 0.16 }}>
                    <button className="document-card-main" onClick={() => selectDocument(document.id)} aria-label={`Open ${document.filename}`}>
                      <span className="doc-icon"><FileText size={19} /></span>
                      <span className="document-card-info">
                        <strong>{document.filename}</strong>
                        <small><span className="status-dot" />{document.processing_status || 'processed'} <i />{document.file_type?.toUpperCase()} <i />{document.total_pages} pages <i />{document.total_chunks} chunks <i />{document.topic_count || 0} topics</small>
                      </span>
                      <span className="document-date"><Clock3 size={13} />{formatDate(document.created_at)}</span>
                      <ChevronRight className="document-chevron" size={17} />
                    </button>
                    <button className="icon-button delete-document" onClick={() => remove(document)} disabled={!!busy} aria-label={`Delete ${document.filename}`}>
                      {busy === `delete-${document.id}` ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />}
                    </button>
                  </motion.article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="materials-detail">
          {!selectedDocument ? (
            <section className="panel detail-placeholder">
              <div className="detail-placeholder-art"><FileText size={24} /></div>
              <p className="eyebrow">DOCUMENT DETAILS</p>
              <h3>Choose a material</h3>
              <p className="muted-copy">Select a document to review its topics, page count, and extracted text preview.</p>
            </section>
          ) : (
            <section className="panel detail-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">SELECTED MATERIAL</p><h3>Document details</h3></div>
                <span className="status-pill status-ready"><i /> {selectedDocument.processing_status || 'Ready'}</span>
              </div>
              <div className="detail-file-title"><span className="doc-icon"><FileText size={19} /></span><strong>{selectedDocument.filename}</strong></div>
              <div className="detail-metrics">
                <div><span>Pages</span><strong>{selectedDocument.total_pages}</strong></div>
                <div><span>Indexed chunks</span><strong>{selectedDocument.total_chunks}</strong></div>
                <div><span>Topics</span><strong>{details?.topics?.length ?? selectedDocument.topic_count ?? '—'}</strong></div>
              </div>
              <div className="detail-topic-list">
                <p className="eyebrow">EXTRACTED TOPICS</p>
                {detailLoading ? <p className="hint-text">Loading topics…</p> : details?.topics?.length ? (
                  <div className="topic-chip-list">{details.topics.map((topic) => <span className="topic-chip" key={topic.id}>{topic.name}</span>)}</div>
                ) : <p className="hint-text">No extracted topics are available.</p>}
              </div>
              <div className="text-preview">
                <p className="eyebrow">EXTRACTED TEXT PREVIEW</p>
                {detailLoading ? <p className="hint-text">Loading document text…</p> : details?.pages?.length ? (
                  <div className="page-preview-list">
                    {details.pages.slice(0, 3).map((page) => (
                      <div className="page-preview" key={page.page}>
                        <span>PAGE {page.page}</span>
                        <p>{page.text.slice(0, 340)}{page.text.length > 340 ? '…' : ''}</p>
                      </div>
                    ))}
                    {details.pages.length > 3 && <p className="hint-text">{details.pages.length - 3} more pages</p>}
                  </div>
                ) : <p className="hint-text">Upload a material to see its extracted text.</p>}
              </div>
              <div className="detail-footer"><span>Added {formatDate(selectedDocument.created_at)}</span><button className="text-link" onClick={() => notify(`${selectedDocument.filename} remains selected as your study context.`)}>Use as study context <ChevronRight size={14} /></button></div>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

function SparkleIcon() {
  return <FileUp size={16} />
}

function FileStackIcon() {
  return <FileText size={22} />
}
