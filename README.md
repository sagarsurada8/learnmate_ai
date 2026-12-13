# LearnMate AI

LearnMate AI is a local study workspace with PDF/text ingestion, a document-grounded
tutor, source-based question generation and answer evaluation, topic progress, and
English/Hindi AI learning output.

## Requirements

- Python 3.10 or newer (Python 3.11 or 3.12 recommended)
- Node.js 20.9 or newer and npm
- A Gemini API key for AI chat, question generation, and answer evaluation

## Run locally (Windows PowerShell)

Open two PowerShell terminals in the project folder.

### 1. Configure and run the backend

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend\.env` and set `GEMINI_API_KEY` to your own key. Then start the API:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API health check is at <http://127.0.0.1:8000/health>; interactive API docs
are at <http://127.0.0.1:8000/docs>. The SQLite database, PDF uploads, and local
vector index are stored under `backend\`. On startup, the backend loads its local
embedding model once before it accepts requests. This can take around a minute on
a cold start; the first upload no longer has to wait for model loading as well.

### 2. Install and run the frontend

In the second terminal, from the project folder:

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. The frontend uses
`http://localhost:8000` by default. To use a different backend, set
`NEXT_PUBLIC_API_URL` before starting Next.js.

## Use the learning modules

1. **Study Materials:** Upload a text-based PDF (up to 10 MB) or paste at least
   20 characters of notes. Select the material to view extracted text and topics.
2. **AI Tutor:** Ask a question with a material selected. Answers are grounded in
   retrieved document passages and include page citations; unsupported questions
   are declined.
3. **Question Studio:** Choose a topic, question style, difficulty, and count, then
   generate a practice set from the selected material.
4. **Practice Arena:** Submit typed answers for a score out of 10, correct points,
   missing concepts, explanation, and source pages.
5. **Weak Topics / Analytics:** Complete practice attempts to build saved topic
   scores. Repeated low-scoring topics can be practiced again from the weak-topic
   view.
6. **English / Hindi:** Use the language selector in the top bar. AI-generated
   questions, tutor replies, and evaluation feedback follow the selected language.

## Checks

```powershell
cd frontend
npm test
npm run lint
npm run build
```

With the backend virtual environment activated from `backend\`, validate Python
syntax with:

```powershell
python -m compileall app
```

## Deploy the frontend to Netlify

The root `netlify.toml` configures Netlify to build the Next.js app from `frontend\`.
To deploy, sign in to Netlify, choose **Add new site → Import an existing project**,
connect GitHub, and select `sagarsurada8/learnmate_ai`. Netlify will use the
repository build configuration. The deploy publishes the frontend only; AI chat,
uploads, question generation, and progress require a separately hosted FastAPI
backend.

When a public HTTPS backend is available, add `NEXT_PUBLIC_API_URL` to the Netlify
site's environment variables and redeploy. Without it, the production frontend
does not send API requests to a visitor's local `localhost`.
