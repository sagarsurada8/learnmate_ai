'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion'
import {
  Activity, Bell, BookOpen, BrainCircuit, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, FileStack, LayoutDashboard, Menu, Search,
  Settings, Sparkles, Target, X,
} from 'lucide-react'
import { useLearning } from '../../app/providers/LearningProvider'

const navigation = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/materials', label: 'Study Materials', icon: FileStack },
  { href: '/tutor', label: 'AI Tutor', icon: BrainCircuit },
  { href: '/questions', label: 'Question Studio', icon: Sparkles },
  { href: '/practice', label: 'Practice Arena', icon: CircleHelp },
  { href: '/weak-topics', label: 'Weak Topics', icon: Target },
  { href: '/analytics', label: 'Analytics', icon: Activity },
  { href: '/settings', label: 'Settings', icon: Settings },
]

const titles = Object.fromEntries(navigation.map(({ href, label }) => [href, label]))

export default function AppLayout({ children }) {
  const pathname = usePathname()
  const prefersReducedMotion = useReducedMotion()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const {
    documents, selectedDocumentId, selectDocument,
    language, setLanguage, reducedMotion, toast, dismissToast, notify, globalError, clearGlobalError,
    searchQuery, setSearchQuery,
  } = useLearning()

  const sidebar = (mobile = false) => (
    <motion.aside
      className={`sidebar ${mobile ? 'sidebar-mobile' : ''} ${collapsed && !mobile ? 'sidebar-collapsed' : ''}`}
      animate={prefersReducedMotion || mobile ? undefined : { width: collapsed ? 82 : 254 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      <div className="brand-row">
        <div className="brand-mark"><BrainCircuit size={21} /></div>
        {(!collapsed || mobile) && <span className="brand-name">learnmate<span>.ai</span></span>}
        {!mobile && (
          <button className="icon-button sidebar-collapse" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
        )}
        {mobile && <button className="icon-button mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={19} /></button>}
      </div>

      <div className="nav-caption">{(!collapsed || mobile) && 'WORKSPACE'}</div>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              title={collapsed && !mobile ? label : undefined}
              className={`nav-link ${active ? 'nav-link-active' : ''} ${collapsed && !mobile ? 'nav-link-icon-only' : ''}`}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              {(!collapsed || mobile) && <span>{label}</span>}
              {active && <motion.i className="nav-active-indicator" layoutId="active-nav" />}
            </Link>
          )
        })}
      </nav>

      {(!collapsed || mobile) && (
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <Sparkles size={16} />
            <p>Learn a little every day.<br /><span>Your future self will thank you.</span></p>
          </div>
          <div className="profile-mini">
            <div className="avatar">L</div>
            <div><strong>Learner</strong><span>Personal workspace</span></div>
            <ChevronDown size={15} />
          </div>
        </div>
      )}
    </motion.aside>
  )

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
    <div className="app-shell">
      {sidebar()}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="mobile-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)}>
            <motion.div initial={{ x: -270 }} animate={{ x: 0 }} exit={{ x: -270 }} transition={{ duration: 0.2 }} onClick={(event) => event.stopPropagation()}>
              {sidebar(true)}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
            <div>
              <p className="eyebrow">LEARNMATE AI / WORKSPACE</p>
              <h1 className="topbar-title">{titles[pathname] || 'LearnMate AI'}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={16} />
              <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search materials..." aria-label="Search materials" />
              <kbd>/</kbd>
            </label>
            <label className="document-select-wrap">
              <BookOpen size={15} />
              <select aria-label="Selected study document" value={selectedDocumentId} onChange={(event) => selectDocument(event.target.value)}>
                <option value="">All materials</option>
                {documents.map((document) => <option key={document.id} value={document.id}>{document.filename}</option>)}
              </select>
              <ChevronDown size={14} />
            </label>
            <label className="language-select">
              <select aria-label="AI learning language" value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option value="en">EN</option>
                <option value="hi">HI</option>
              </select>
            </label>
            <button className="icon-button notification-button" onClick={() => notify('You are all caught up.')} aria-label="Notifications">
              <Bell size={18} /><i />
            </button>
            <div className="avatar topbar-avatar" aria-label="Learner profile">L</div>
          </div>
        </header>

        {(globalError || toast) && (
          <div className="toast-stack" aria-live="polite">
            {globalError && <div className="toast toast-error"><span>{globalError}</span><button onClick={clearGlobalError} aria-label="Dismiss error"><X size={15} /></button></div>}
            {toast && <div className={`toast toast-${toast.tone}`}><span>{toast.message}</span><button onClick={dismissToast} aria-label="Dismiss notification"><X size={15} /></button></div>}
          </div>
        )}
        <main className="main-content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
    </MotionConfig>
  )
}
