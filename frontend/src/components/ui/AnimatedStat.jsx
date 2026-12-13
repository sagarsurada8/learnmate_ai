'use client'

import { useEffect } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

export default function AnimatedStat({ label, value, suffix = '', icon: Icon, detail }) {
  const reduce = useReducedMotion()
  const count = useMotionValue(0)
  const spring = useSpring(count, { stiffness: 85, damping: 22 })
  const formatted = useTransform(spring, (current) => (
    Number.isInteger(value) ? Math.round(current).toLocaleString() : current.toFixed(1)
  ))

  useEffect(() => {
    count.set(reduce ? value : value)
  }, [count, value, reduce])

  return (
    <motion.article className="stat-card" whileHover={reduce ? undefined : { y: -3, borderColor: 'rgba(144,112,255,.42)' }} transition={{ duration: 0.18 }}>
      <div className="stat-top">
        <span>{label}</span>
        {Icon && <span className="stat-icon"><Icon size={17} /></span>}
      </div>
      <div className="stat-value"><motion.span>{formatted}</motion.span>{suffix && <small>{suffix}</small>}</div>
      {detail && <p className="stat-detail">{detail}</p>}
    </motion.article>
  )
}
