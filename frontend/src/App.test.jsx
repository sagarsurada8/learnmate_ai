// Runtime validation coverage for the existing LearnMate app shell.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    create: () => api,
  },
}))

import App from './App'

describe('LearnMate app shell', () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ data: { documents: [] } })
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the study workspace and navigates to the empty document library', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Upload PDF' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Library' }))
    expect(screen.getByText('No documents uploaded yet.')).toBeTruthy()
    expect(api.get).toHaveBeenCalledWith('/api/documents')
  })
})
