'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { documentsApi } from '../../services/api'

const LearningContext = createContext(null)

export function LearningProvider({ children }) {
  const [documents, setDocuments] = useState([])
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [questions, setQuestions] = useState([])
  const [chatMessages, setChatMessages] = useState([])
  const [language, setLanguage] = useState('en')
  const [reducedMotion, setReducedMotion] = useState(false)
  const [toast, setToast] = useState(null)
  const [globalError, setGlobalError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [ready, setReady] = useState(false)
  const toastTimer = useRef(null)

  const notify = useCallback((message, tone = 'success') => {
    setToast({ message, tone })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 4200)
  }, [])

  const reloadDocuments = useCallback(async () => {
    const result = await documentsApi.list()
    setDocuments(result)
    return result
  }, [])

  useEffect(() => {
    setSelectedDocumentId(window.localStorage.getItem('learnmate.selectedDocument') || '')
    setLanguage(window.localStorage.getItem('learnmate.language') || 'en')
    setReducedMotion(window.localStorage.getItem('learnmate.reducedMotion') === 'true')
    setReady(true)
    reloadDocuments().catch((error) => {
      setGlobalError(error?.response?.data?.detail || error.message || 'Could not load your materials.')
    })
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [reloadDocuments])

  useEffect(() => {
    if (ready) window.localStorage.setItem('learnmate.selectedDocument', selectedDocumentId)
  }, [ready, selectedDocumentId])

  useEffect(() => {
    if (ready) window.localStorage.setItem('learnmate.language', language)
  }, [ready, language])

  useEffect(() => {
    if (ready) window.localStorage.setItem('learnmate.reducedMotion', String(reducedMotion))
  }, [ready, reducedMotion])

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === selectedDocumentId) || null,
    [documents, selectedDocumentId],
  )

  const selectDocument = useCallback((documentId) => {
    setSelectedDocumentId(documentId)
    setChatMessages([])
    setQuestions([])
  }, [])

  const value = useMemo(() => ({
    documents,
    reloadDocuments,
    selectedDocumentId,
    selectedDocument,
    selectDocument,
    questions,
    setQuestions,
    chatMessages,
    setChatMessages,
    language,
    setLanguage,
    reducedMotion,
    setReducedMotion,
    toast,
    notify,
    dismissToast: () => setToast(null),
    globalError,
    clearGlobalError: () => setGlobalError(''),
    searchQuery,
    setSearchQuery,
    ready,
  }), [
    documents, reloadDocuments, selectedDocumentId, selectedDocument, selectDocument,
    questions, chatMessages, language, reducedMotion, toast, notify, globalError,
    searchQuery, ready,
  ])

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>
}

export function useLearning() {
  const context = useContext(LearningContext)
  if (!context) throw new Error('useLearning must be used within LearningProvider')
  return context
}
