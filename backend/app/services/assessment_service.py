import json
from uuid import uuid4

from app.database import get_connection
from app.rag.vector_store import search_chunks
from app.services.gemini_service import (
    client,
    MODEL_NAME,
    ensure_gemini_available,
    parse_json_response,
)


def get_document_context(document_id, query, k=8):
    results = search_chunks(query=query, document_id=document_id, k=k)
    context = []
    available_pages = set()
    for result in results:
        page = result.metadata.get("page_number", result.metadata.get("page", 0))
        if page:
            available_pages.add(int(page))
        context.append(f"[PAGE {page}]\n{result.page_content}")
    return "\n\n".join(context), sorted(available_pages)


def generate_questions(document_id, question_type="mixed", count=5, difficulty="medium", topic_id=None, language="en"):
    ensure_gemini_available()
    connection = get_connection()
    try:
        document = connection.execute("SELECT id FROM documents WHERE id = ?", (document_id,)).fetchone()
        if not document:
            raise ValueError("Document not found.")

        topic_name = None
        if topic_id:
            topic = connection.execute(
                "SELECT id, name FROM topics WHERE id = ? AND document_id = ?",
                (topic_id, document_id),
            ).fetchone()
            if not topic:
                raise ValueError("Topic not found.")
            topic_name = topic["name"]
            topic_rows = [topic]
        else:
            topic_rows = connection.execute(
                "SELECT id, name FROM topics WHERE document_id = ? ORDER BY name",
                (document_id,),
            ).fetchall()
        topic_ids_by_name = {row["name"].casefold(): row["id"] for row in topic_rows}
        topic_names = [row["name"] for row in topic_rows]
    finally:
        connection.close()

    query = topic_name or "Important concepts, definitions, explanations, examples and processes"
    context, available_pages = get_document_context(document_id, query)
    if not context:
        raise ValueError("No study material found for this document.")
    response_language = "Hindi" if language == "hi" else "English"

    prompt = f"""
Generate exactly {count} educational questions using ONLY the study material below.
Question type: {question_type}
Difficulty: {difficulty}
Topic: {topic_name or "All document topics"}
Available document topics: {", ".join(topic_names)}

Allowed types: why, how, scenario, explain, identify_mistake, application.
For each question, choose the most relevant topic using its exact name from the available topics.
Return valid JSON only with:
{{"questions":[{{"question":"...","type":"why","topic":"exact topic name","source_pages":[1],"concepts":["..."]}}]}}
No facts or source pages may be outside the supplied evidence.
Write all question text in {response_language}. Preserve technical terms when translating them would be unclear.

STUDY MATERIAL:
{context}
"""
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config={"response_mime_type": "application/json"},
    )
    data = parse_json_response(response.text)
    questions = []

    connection = get_connection()
    try:
        for item in data.get("questions", [])[:count]:
            question = str(item.get("question", "")).strip()
            if not question:
                continue
            pages = [int(page) for page in item.get("source_pages", []) if int(page) in available_pages] if item.get("source_pages") else []
            concepts = [str(value) for value in item.get("concepts", []) if str(value).strip()]
            question_topic_id = topic_id or topic_ids_by_name.get(str(item.get("topic", "")).strip().casefold())
            if not question_topic_id and topic_rows:
                matching_chunks = search_chunks(query=question, document_id=document_id, k=1)
                matched_topic_name = (
                    (matching_chunks[0].metadata.get("topic") or "").casefold()
                    if matching_chunks else ""
                )
                question_topic_id = topic_ids_by_name.get(matched_topic_name)
            question_id = str(uuid4())
            connection.execute(
                """
                INSERT INTO questions (
                    id, document_id, topic_id, question, question_type, difficulty,
                    source_pages, concepts
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    question_id,
                    document_id,
                    question_topic_id,
                    question,
                    item.get("type", "explain"),
                    difficulty,
                    json.dumps(pages),
                    json.dumps(concepts),
                ),
            )
            questions.append({
                "id": question_id,
                "question": question,
                "type": item.get("type", "explain"),
                "difficulty": difficulty,
                "topic_id": question_topic_id,
                "topic_name": next(
                    (row["name"] for row in topic_rows if row["id"] == question_topic_id),
                    None,
                ),
                "source_pages": pages,
            })
        connection.commit()
    finally:
        connection.close()

    return questions


def evaluate_answer(document_id, question, student_answer, question_id=None, topic_id=None, language="en"):
    ensure_gemini_available()
    connection = get_connection()
    try:
        document = connection.execute("SELECT id FROM documents WHERE id = ?", (document_id,)).fetchone()
        if not document:
            raise ValueError("Document not found.")
        if question_id and not topic_id:
            saved_question = connection.execute(
                "SELECT topic_id FROM questions WHERE id = ? AND document_id = ?",
                (question_id, document_id),
            ).fetchone()
            if saved_question:
                topic_id = saved_question["topic_id"]
    finally:
        connection.close()

    context, available_pages = get_document_context(document_id, question, k=6)
    if not context:
        raise ValueError("No relevant study material found.")
    response_language = "Hindi" if language == "hi" else "English"

    prompt = f"""
You are an educational answer evaluator.
Evaluate the student's answer using ONLY the supplied study material.
Write all feedback, explanations, correct points, missing points, and improvement suggestions in {response_language}. Preserve technical terms when translating them would be unclear.

QUESTION:
{question}

STUDENT ANSWER:
{student_answer}

STUDY MATERIAL:
{context}

Rules:
- Accept equivalent wording.
- Score 0 to 10.
- Do not award unsupported claims.
- Missing concepts and improvement suggestions.
- Return confidence_level: low, medium, or high.
- Return JSON only:
{{"score":0,"correct_points":[],"missing_points":[],"explanation":"","improvement_tip":"","needs_more_context":false,"confidence_level":"low","source_pages":[]}}
"""
    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config={"response_mime_type": "application/json"},
    )
    result = parse_json_response(response.text)
    score = max(0, min(10, int(result.get("score", 0))))
    source_pages = []
    for page in result.get("source_pages", []):
        try:
            page_int = int(page)
            if page_int in available_pages:
                source_pages.append(page_int)
        except (TypeError, ValueError):
            pass

    if result.get("needs_more_context"):
        score = 0

    feedback = json.dumps({
        "correct_points": result.get("correct_points", []),
        "missing_points": result.get("missing_points", []),
        "explanation": result.get("explanation", ""),
        "improvement_tip": result.get("improvement_tip", ""),
        "confidence_level": result.get("confidence_level", "low"),
    })

    connection = get_connection()
    try:
        attempt_id = str(uuid4())
        connection.execute(
            """
            INSERT INTO attempts (
                id, document_id, question_id, topic_id, user_answer,
                score, feedback, source_pages
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                attempt_id,
                document_id,
                question_id,
                topic_id,
                student_answer,
                score,
                feedback,
                json.dumps(source_pages),
            ),
        )
        connection.commit()
    finally:
        connection.close()

    update_topic_progress(document_id)

    result["score"] = score
    result["source_pages"] = source_pages
    result["attempt_id"] = attempt_id
    result.setdefault("confidence_level", "low")
    return result


def update_topic_progress(document_id):
    connection = get_connection()
    try:
        topic_rows = connection.execute(
            "SELECT id, name FROM topics WHERE document_id = ?",
            (document_id,),
        ).fetchall()
        for topic in topic_rows:
            attempt_rows = connection.execute(
                "SELECT score FROM attempts WHERE document_id = ? AND topic_id = ?",
                (document_id, topic["id"]),
            ).fetchall()
            total = len(attempt_rows)
            if not total:
                continue
            average = sum(float(row["score"]) for row in attempt_rows) / total
            correct = sum(1 for row in attempt_rows if float(row["score"]) >= 7)
            incorrect = total - correct
            percentage = (average / 10) * 100
            status = "Weak" if average < 5 and total >= 2 else "Needs Practice" if average <= 7 else "Strong"
            connection.execute(
                """
                INSERT INTO topic_progress (
                    document_id, topic_id, average_score, total_attempts,
                    correct_answers, incorrect_answers, performance_percentage,
                    learning_status, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(document_id, topic_id) DO UPDATE SET
                    average_score=excluded.average_score,
                    total_attempts=excluded.total_attempts,
                    correct_answers=excluded.correct_answers,
                    incorrect_answers=excluded.incorrect_answers,
                    performance_percentage=excluded.performance_percentage,
                    learning_status=excluded.learning_status,
                    updated_at=CURRENT_TIMESTAMP
                """,
                (document_id, topic["id"], average, total, correct, incorrect, percentage, status),
            )
        connection.commit()
    finally:
        connection.close()
