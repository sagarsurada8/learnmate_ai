'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useLearning } from '../../app/providers/LearningProvider'

const KnowledgeCanvas = dynamic(() => import('./KnowledgeCanvas'), {
  ssr: false,
  loading: () => <div className="hero-orb-fallback" aria-hidden="true" />,
})

export default function HeroScene() {
  const [webglAvailable, setWebglAvailable] = useState(false)
  const reduce = useReducedMotion()
  const { reducedMotion: userReducedMotion } = useLearning()

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas')
      setWebglAvailable(Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))))
    } catch {
      setWebglAvailable(false)
    }
  }, [])

  return (
    <div className="hero-scene" aria-hidden="true">
      {webglAvailable && !reduce && !userReducedMotion
        ? <KnowledgeCanvas />
        : <div className="hero-orb-fallback" />}
    </div>
  )
}
