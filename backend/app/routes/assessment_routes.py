
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

from app.services.assessment_service import (
    generate_questions,
    evaluate_answer
)

router = APIRouter(
    prefix="/api/assessment",
    tags=["Question Generation and Evaluation"]
)


class GenerateRequest(BaseModel):
    document_id: str
    question_type: str = "mixed"
    count: int = Field(default=5, ge=1, le=10)
    difficulty: str = "medium"
    topic_id: str | None = None
    language: Literal["en", "hi"] = "en"


class EvaluateRequest(BaseModel):
    document_id: str
    question: str = Field(min_length=3, max_length=2000)
    student_answer: str = Field(min_length=1, max_length=5000)
    question_id: str | None = None
    topic_id: str | None = None
    language: Literal["en", "hi"] = "en"


@router.post("/generate")
def generate(request: GenerateRequest):
    try:
        questions = generate_questions(
            document_id=request.document_id,
            question_type=request.question_type,
            count=request.count,
            difficulty=request.difficulty,
            topic_id=request.topic_id,
            language=request.language,
        )

        return {"questions": questions}

    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))

    except Exception as error:
        print("Question generation error:", str(error))
        message = str(error)
        if "UNAVAILABLE" in message or "503" in message:
            raise HTTPException(status_code=503, detail="Gemini is temporarily unavailable. Please retry.")
        raise HTTPException(
            status_code=500,
            detail="Could not generate questions. Check backend logs."
        )


@router.post("/evaluate")
def evaluate(request: EvaluateRequest):
    try:
        result = evaluate_answer(
            document_id=request.document_id,
            question=request.question,
            student_answer=request.student_answer,
            question_id=request.question_id,
            topic_id=request.topic_id,
            language=request.language,
        )

        return result

    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))

    except Exception as error:
        print("Answer evaluation error:", str(error))
        message = str(error)
        if "UNAVAILABLE" in message or "503" in message:
            raise HTTPException(status_code=503, detail="Gemini is temporarily unavailable. Please retry.")
        raise HTTPException(
            status_code=500,
            detail="Could not evaluate the answer. Check backend logs."
        )
