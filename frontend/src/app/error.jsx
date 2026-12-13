'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error('LearnMate route error:', error)
  }, [error])

  return (
    <section className="panel route-error" role="alert">
      <span className="empty-icon"><AlertTriangle size={21} /></span>
      <p className="eyebrow">SOMETHING WENT WRONG</p>
      <h2>This page could not load.</h2>
      <p>Try again. Your saved study materials and progress have not been changed.</p>
      <button className="button button-primary" onClick={() => reset()}><RotateCcw size={15} /> Try again</button>
    </section>
  )
}
