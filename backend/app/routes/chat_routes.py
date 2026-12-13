
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

from app.rag.vector_store import search_chunks
from app.services.gemini_service import generate_tutor_answer
from app.database import get_connection

router = APIRouter(prefix="/api/chat", tags=["AI Tutor"])


class ChatRequest(BaseModel):
    document_id: str
    question: str = Field(min_length=2, max_length=2000)
    language: Literal["en", "hi"] = "en"


@router.post("/")
def chat_with_document(request: ChatRequest):
    try:
        connection = get_connection()
        try:
            exists = connection.execute(
                "SELECT id FROM documents WHERE id = ?", (request.document_id,)
            ).fetchone()
        finally:
            connection.close()
        if not exists:
            raise HTTPException(status_code=404, detail="Document not found.")

        # Retrieve relevant chunks from this document only.
        results = search_chunks(
            query=request.question,
            document_id=request.document_id,
            k=4
        )

        if not results:
            return {
                "answer": (
                    "मुझे आपके अपलोड किए गए अध्ययन सामग्री में इस बारे में पर्याप्त जानकारी नहीं मिली।"
                    if request.language == "hi"
                    else "I couldn't find enough information about this in your uploaded study material."
                ),
                "sources": []
            }

        context_parts = []
        sources = []

        for result in results:
            page = result.metadata.get("page", "Unknown")

            context_parts.append(
                f"[Source: Page {page}]\n{result.page_content}"
            )

            sources.append({
                "page": page,
                "excerpt": result.page_content[:250]
            })

        context = "\n\n".join(context_parts)

        answer = generate_tutor_answer(
            question=request.question,
            context=context,
            language=request.language,
        )

        # Remove duplicate page references.
        unique_sources = {
            source["page"]: source for source in sources
        }

        if "couldn't find enough information" in answer.lower():
            unique_sources = {}

        return {
            "answer": answer,
            "sources": list(unique_sources.values())
        }

    except HTTPException:
        raise
    except Exception as error:
        print("Chat API error:", str(error))
        message = str(error)
        if "UNAVAILABLE" in message or "503" in message:
            raise HTTPException(
                status_code=503,
                detail="Gemini is temporarily unavailable due to high demand. Please retry.",
            )
        raise HTTPException(
            status_code=500,
            detail="Unable to answer your question. Check the backend logs."
        )
