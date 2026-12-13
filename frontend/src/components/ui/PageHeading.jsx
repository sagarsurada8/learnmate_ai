'use client'

import { motion, useReducedMotion } from 'framer-motion'

export default function PageHeading({ eyebrow, title, description, actions }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className="page-heading"
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
    >
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </motion.div>
  )
}
