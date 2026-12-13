// Runtime validation coverage for Next.js application navigation.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

const pathname = vi.hoisted(() => ({ value: '/materials' }))

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a>,
}))

vi.mock('../../app/providers/LearningProvider', () => ({
  useLearning: () => ({
    documents: [],
    selectedDocumentId: '',
    selectDocument: vi.fn(),
    language: 'en',
    setLanguage: vi.fn(),
    reducedMotion: false,
    setReducedMotion: vi.fn(),
    toast: null,
    dismissToast: vi.fn(),
    notify: vi.fn(),
    globalError: '',
    clearGlobalError: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
  }),
}))

import AppLayout from './AppLayout'

describe('Next.js application shell', () => {
  afterEach(() => cleanup())

  it('renders route navigation and identifies the active page', () => {
    render(<AppLayout><p>Materials route content</p></AppLayout>)

    expect(screen.getByRole('heading', { name: 'Study Materials' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Study Materials' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'AI Tutor' }).getAttribute('href')).toBe('/tutor')
    expect(screen.getByText('Materials route content')).toBeTruthy()
  })
})
