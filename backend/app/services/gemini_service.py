
import os
import json
import re
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")


def ensure_gemini_available():
    if client is None:
        raise RuntimeError("GEMINI_API_KEY is missing. Configure backend/.env.")


def parse_json_response(text):
    if not text:
        raise ValueError("Gemini returned an empty response.")
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.I)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


def generate_tutor_answer(question: str, context: str, language: str = "en"):
    ensure_gemini_available()
    response_language = "Hindi" if language == "hi" else "English"
    refusal = (
        "मुझे आपके अपलोड किए गए अध्ययन सामग्री में इस बारे में पर्याप्त जानकारी नहीं मिली।"
        if language == "hi"
        else "I couldn't find enough information about this in your uploaded study material."
    )
    prompt = f"""
You are LearnMate AI, a document-grounded study tutor.
Answer using only the supplied document evidence.
If the evidence does not sufficiently answer the question, clearly state:
"{refusal}"
Never invent facts, quotations, or page numbers.
Write your complete answer in {response_language}. Preserve technical terms when translating them would be unclear.

STUDY MATERIAL:
{context}

STUDENT QUESTION:
{question}

Write a clear and helpful answer.
"""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt
    )

    return response.text or "I couldn't generate an answer. Please try again."
