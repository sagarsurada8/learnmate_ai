import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

from app.database import get_connection
from app.services.assessment_service import generate_questions, update_topic_progress


router = APIRouter(tags=["Learning Analytics"])


class WeakPracticeRequest(BaseModel):
    document_id: str
    topic_ids: list[str] = Field(default_factory=list)
    count: int = Field(default=3, ge=1, le=10)
    language: Literal["en", "hi"] = "en"


@router.get("/api/progress/{document_id}")
def get_progress(document_id: str):
    update_topic_progress(document_id)
    connection = get_connection()
    try:
        document = connection.execute(
            "SELECT id FROM documents WHERE id = ?", (document_id,)
        ).fetchone()
        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")

        progress_rows = connection.execute(
            """
            SELECT tp.topic_id, t.name, tp.average_score, tp.total_attempts,
                   tp.correct_answers, tp.incorrect_answers,
                   tp.performance_percentage, tp.learning_status
            FROM topic_progress tp
            JOIN topics t ON t.id = tp.topic_id
            WHERE tp.document_id = ?
            ORDER BY tp.performance_percentage ASC
            """,
            (document_id,),
        ).fetchall()

        attempts = connection.execute(
            """
            SELECT a.id, a.topic_id, t.name AS topic_name, a.user_answer,
                   a.score, a.feedback, a.source_pages, a.attempted_at
            FROM attempts a
            LEFT JOIN topics t ON t.id = a.topic_id
            WHERE a.document_id = ?
            ORDER BY a.attempted_at DESC
            LIMIT 20
            """,
            (document_id,),
        ).fetchall()

        topics = [dict(row) for row in progress_rows]
        recent = []
        for row in attempts:
            item = dict(row)
            item["source_pages"] = json.loads(item["source_pages"] or "[]")
            recent.append(item)

        total_attempts = connection.execute(
            "SELECT COUNT(*) AS count FROM attempts WHERE document_id = ?",
            (document_id,),
        ).fetchone()["count"]
        all_scores = connection.execute(
            "SELECT score FROM attempts WHERE document_id = ?",
            (document_id,),
        ).fetchall()
        average_score = 0
        if all_scores:
            average_score = sum(float(row["score"]) for row in all_scores) / len(all_scores)

        return {
            "overall": {
                "total_attempts": total_attempts,
                "average_score": round(average_score, 2),
            },
            "topics": topics,
            "strong_topics": [row["name"] for row in topics if row["learning_status"] == "Strong"],
            "weak_topics": [row["name"] for row in topics if row["learning_status"] == "Weak"],
            "practice_topics": [row["name"] for row in topics if row["learning_status"] == "Needs Practice"],
            "recent_activity": recent,
        }
    finally:
        connection.close()


@router.post("/api/practice/weak-topics")
def practice_weak_topics(request: WeakPracticeRequest):
    update_topic_progress(request.document_id)
    connection = get_connection()
    try:
        document = connection.execute(
            "SELECT id FROM documents WHERE id = ?", (request.document_id,)
        ).fetchone()
        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")

        if request.topic_ids:
            placeholders = ",".join("?" for _ in request.topic_ids)
            rows = connection.execute(
                f"""
                SELECT id, name FROM topics
                WHERE document_id = ? AND id IN ({placeholders})
                """,
                (request.document_id, *request.topic_ids),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT t.id, t.name
                FROM topics t
                JOIN topic_progress tp ON tp.topic_id = t.id
                WHERE t.document_id = ? AND tp.document_id = ?
                  AND tp.learning_status = 'Weak'
                ORDER BY tp.average_score ASC
                LIMIT 3
                """,
                (request.document_id, request.document_id),
            ).fetchall()
    finally:
        connection.close()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="No weak topics are available yet. Submit at least two poor attempts.",
        )

    all_questions = []
    for row in rows:
        remaining = request.count - len(all_questions)
        if remaining <= 0:
            break
        all_questions.extend(
            generate_questions(
                document_id=request.document_id,
                question_type="mixed",
                count=max(1, remaining),
                difficulty="practice",
                topic_id=row["id"],
                language=request.language,
            )
        )
    return {"questions": all_questions}
