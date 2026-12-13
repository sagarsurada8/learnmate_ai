// Runtime validation coverage for LearnMate API request contracts.
import { afterEach, describe, expect, it, vi } from 'vitest'

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    create: () => client,
  },
}))

import { documentsApi, learningApi, tutorApi } from './api'

describe('backend API client', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('sends generated-question options using the FastAPI request field names', async () => {
    client.post.mockResolvedValue({ data: { questions: [{ id: 'q-1' }] } })

    await expect(learningApi.generate({
      documentId: 'doc-1',
      questionType: 'scenario',
      count: 3,
      difficulty: 'hard',
      topicId: 'topic-1',
      language: 'hi',
    })).resolves.toEqual([{ id: 'q-1' }])

    expect(client.post).toHaveBeenCalledWith('/api/assessment/generate', {
      document_id: 'doc-1',
      question_type: 'scenario',
      count: 3,
      difficulty: 'hard',
      topic_id: 'topic-1',
      language: 'hi',
    })
  })

  it('keeps chat scoped to the selected document', async () => {
    client.post.mockResolvedValue({ data: { answer: 'Grounded answer', sources: [] } })

    await tutorApi.ask('doc-2', 'Explain this', 'hi')

    expect(client.post).toHaveBeenCalledWith('/api/chat/', {
      document_id: 'doc-2',
      question: 'Explain this',
      language: 'hi',
    })
  })

  it('sends the selected language when evaluating answers and creating weak-topic practice', async () => {
    client.post.mockResolvedValue({ data: { score: 8, questions: [] } })

    await learningApi.evaluate({
      documentId: 'doc-5',
      question: 'Explain cell division',
      answer: '...',
      language: 'hi',
    })
    await learningApi.practiceWeakTopics({
      documentId: 'doc-5',
      topicIds: ['topic-5'],
      count: 3,
      language: 'hi',
    })

    expect(client.post).toHaveBeenNthCalledWith(1, '/api/assessment/evaluate', {
      document_id: 'doc-5',
      question: 'Explain cell division',
      student_answer: '...',
      question_id: null,
      topic_id: null,
      language: 'hi',
    })
    expect(client.post).toHaveBeenNthCalledWith(2, '/api/practice/weak-topics', {
      document_id: 'doc-5',
      topic_ids: ['topic-5'],
      count: 3,
      language: 'hi',
    })
  })

  it('uses the existing upload, details, and delete document endpoints', async () => {
    const pdf = new File(['%PDF'], 'notes.pdf', { type: 'application/pdf' })
    client.post.mockResolvedValue({ data: { document_id: 'doc-3' } })
    client.get.mockResolvedValue({ data: { pages: [] } })
    client.delete.mockResolvedValue({ data: { message: 'deleted' } })

    await documentsApi.upload(pdf)
    await documentsApi.detail('doc-3')
    await documentsApi.remove('doc-3')

    expect(client.post).toHaveBeenCalledWith(
      '/api/documents/upload',
      expect.any(FormData),
      { timeout: 180000 },
    )
    expect(client.get).toHaveBeenCalledWith('/api/documents/doc-3')
    expect(client.delete).toHaveBeenCalledWith('/api/documents/doc-3')
  })

  it('fetches persisted progress for one document', async () => {
    client.get.mockResolvedValue({ data: { overall: { total_attempts: 2 } } })

    await expect(learningApi.progress('doc-4')).resolves.toEqual({
      overall: { total_attempts: 2 },
    })
    expect(client.get).toHaveBeenCalledWith('/api/progress/doc-4')
  })
})
