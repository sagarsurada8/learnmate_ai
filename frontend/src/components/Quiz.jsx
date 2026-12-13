
import { useState } from 'react'
import axios from 'axios'
import { Brain, Loader2, Send, CheckCircle, RotateCcw } from 'lucide-react'

const API_URL = 'http://localhost:8000'

function Quiz({ documentId }) {
  const [questions, setQuestions] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [evaluating, setEvaluating] = useState(false)
  const [error, setError] = useState('')
  const [questionType, setQuestionType] = useState('mixed')

  const generateQuiz = async () => {
    setLoading(true)
    setError('')
    setQuestions([])
    setResult(null)
    setAnswer('')
    setCurrentIndex(0)

    try {
      const response = await axios.post(
        `${API_URL}/api/assessment/generate`,
        {
          document_id: documentId,
          question_type: questionType,
          count: 5,
        }
      )

      if (!response.data.questions?.length) {
        throw new Error('No questions were generated.')
      }

      setQuestions(response.data.questions)
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        'Question generation failed.'
      )
    } finally {
      setLoading(false)
    }
  }

  const submitAnswer = async () => {
    if (!answer.trim()) {
      setError('Please write your answer first.')
      return
    }

    setEvaluating(true)
    setError('')

    try {
      const response = await axios.post(
        `${API_URL}/api/assessment/evaluate`,
        {
          document_id: documentId,
          question: questions[currentIndex].question,
          student_answer: answer,
        }
      )

      setResult(response.data)
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Answer evaluation failed.'
      )
    } finally {
      setEvaluating(false)
    }
  }

  const nextQuestion = () => {
    setCurrentIndex((index) => index + 1)
    setAnswer('')
    setResult(null)
    setError('')
  }

  const restartQuiz = () => {
    setQuestions([])
    setCurrentIndex(0)
    setAnswer('')
    setResult(null)
    setError('')
  }

  if (!documentId) return null

  return (
    <section className="mt-8 rounded-2xl border bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <Brain className="text-indigo-600" size={30} />
        <div>
          <h2 className="text-xl font-bold">Understanding Practice</h2>
          <p className="text-sm text-slate-500">
            Test your understanding of your uploaded material.
          </p>
        </div>
      </div>

      {questions.length === 0 && (
        <div>
          <label className="mb-2 block text-sm font-medium">
            Question style
          </label>

          <select
            value={questionType}
            onChange={(event) => setQuestionType(event.target.value)}
            className="w-full rounded-xl border px-4 py-3"
          >
            <option value="mixed">Mixed understanding questions</option>
            <option value="why">Why questions</option>
            <option value="how">How questions</option>
            <option value="scenario">Scenario-based questions</option>
            <option value="explain">Explain in your own words</option>
            <option value="identify_mistake">Identify the mistake</option>
          </select>

          <button
            onClick={generateQuiz}
            disabled={loading}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                Generating questions...
              </>
            ) : (
              <>
                <Brain size={20} />
                Generate 5 Questions
              </>
            )}
          </button>
        </div>
      )}

      {questions.length > 0 && (
        <>
          <div className="mb-5 flex items-center justify-between">
            <p className="text-sm font-semibold text-indigo-600">
              Question {currentIndex + 1} of {questions.length}
            </p>

            <button
              onClick={restartQuiz}
              className="flex items-center gap-1 text-sm text-slate-500 hover:text-indigo-600"
            >
              <RotateCcw size={15} />
              Restart
            </button>
          </div>

          <div className="mb-5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600"
              style={{
                width: `${((currentIndex + 1) / questions.length) * 100}%`
              }}
            />
          </div>

          <div className="rounded-xl bg-indigo-50 p-5">
            <p className="mb-2 text-xs font-semibold uppercase text-indigo-600">
              {questions[currentIndex].type.replaceAll('_', ' ')}
            </p>
            <h3 className="text-lg font-semibold leading-7">
              {questions[currentIndex].question}
            </h3>
          </div>

          <label className="mb-2 mt-6 block font-semibold">
            Your answer
          </label>

          <textarea
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Explain your answer in your own words..."
            rows={5}
            disabled={!!result || evaluating}
            className="w-full rounded-xl border p-4 outline-none focus:border-indigo-500 disabled:bg-slate-50"
          />

          {!result && (
            <button
              onClick={submitAnswer}
              disabled={evaluating || !answer.trim()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {evaluating ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Evaluating...
                </>
              ) : (
                <>
                  <Send size={20} />
                  Submit Answer
                </>
              )}
            </button>
          )}

          {result && (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-indigo-50 p-5">
                <p className="text-sm font-semibold text-indigo-700">
                  Your Score
                </p>
                <p className="mt-2 text-4xl font-bold text-indigo-700">
                  {result.score}/10
                </p>
              </div>

              {result.needs_more_context ? (
                <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                  There is not enough information in the uploaded material
                  to evaluate this answer reliably.
                </p>
              ) : (
                <>
                  <div className="rounded-xl bg-green-50 p-5">
                    <h4 className="mb-2 flex items-center gap-2 font-semibold text-green-800">
                      <CheckCircle size={18} />
                      Correct points
                    </h4>
                    {result.correct_points?.length ? (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-green-800">
                        {result.correct_points.map((point, index) => (
                          <li key={index}>{point}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-green-800">
                        No correct points identified.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-amber-50 p-5">
                    <h4 className="mb-2 font-semibold text-amber-800">
                      Missing points
                    </h4>
                    {result.missing_points?.length ? (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
                        {result.missing_points.map((point, index) => (
                          <li key={index}>{point}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-amber-800">
                        No important missing points identified.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-5">
                    <h4 className="mb-2 font-semibold">Explanation</h4>
                    <p className="text-sm leading-7 text-slate-700">
                      {result.explanation}
                    </p>

                    <h4 className="mb-2 mt-4 font-semibold">
                      Improvement tip
                    </h4>
                    <p className="text-sm leading-7 text-slate-700">
                      {result.improvement_tip}
                    </p>
                  </div>

                  {result.source_pages?.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Reference pages: {result.source_pages.join(', ')}
                    </p>
                  )}
                </>
              )}

              {currentIndex < questions.length - 1 ? (
                <button
                  onClick={nextQuestion}
                  className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                >
                  Next Question
                </button>
              ) : (
                <button
                  onClick={restartQuiz}
                  className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                >
                  Finish and Start Again
                </button>
              )}
            </div>
          )}
        </>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  )
}

export default Quiz
