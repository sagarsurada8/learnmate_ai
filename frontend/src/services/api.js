import axios from 'axios'

export const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')

const client = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
})

const MATERIAL_PROCESSING_TIMEOUT_MS = 180000

export const documentsApi = {
  async list() {
    const response = await client.get('/api/documents')
    return response.data.documents
  },
  async detail(documentId) {
    const response = await client.get(`/api/documents/${documentId}`)
    return response.data
  },
  async topics(documentId) {
    const response = await client.get(`/api/documents/${documentId}/topics`)
    return response.data.topics
  },
  async upload(file) {
    const body = new FormData()
    body.append('file', file)
    const response = await client.post('/api/documents/upload', body, {
      timeout: MATERIAL_PROCESSING_TIMEOUT_MS,
    })
    return response.data
  },
  async saveText(title, text) {
    const response = await client.post('/api/documents/text', { title, text }, {
      timeout: MATERIAL_PROCESSING_TIMEOUT_MS,
    })
    return response.data
  },
  async remove(documentId) {
    const response = await client.delete(`/api/documents/${documentId}`)
    return response.data
  },
}

export const tutorApi = {
  async ask(documentId, question, language = 'en') {
    const response = await client.post('/api/chat/', { document_id: documentId, question, language })
    return response.data
  },
}

export const learningApi = {
  async generate({ documentId, questionType, count, difficulty, topicId, language = 'en' }) {
    const response = await client.post('/api/assessment/generate', {
      document_id: documentId,
      question_type: questionType,
      count,
      difficulty,
      topic_id: topicId || null,
      language,
    })
    return response.data.questions
  },
  async evaluate({ documentId, question, answer, questionId, topicId, language = 'en' }) {
    const response = await client.post('/api/assessment/evaluate', {
      document_id: documentId,
      question,
      student_answer: answer,
      question_id: questionId || null,
      topic_id: topicId || null,
      language,
    })
    return response.data
  },
  async progress(documentId) {
    const response = await client.get(`/api/progress/${documentId}`)
    return response.data
  },
  async practiceWeakTopics({ documentId, topicIds, count, language = 'en' }) {
    const response = await client.post('/api/practice/weak-topics', {
      document_id: documentId,
      topic_ids: topicIds,
      count,
      language,
    })
    return response.data.questions
  },
}

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.detail || error?.message || fallback
}
