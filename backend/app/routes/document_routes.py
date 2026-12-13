import hashlib
import os
import re
import tempfile
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel, Field

from app.database import get_connection, init_database
from app.rag.vector_store import delete_document_vectors
from app.services.pdf_service import extract_pdf_text
from app.services.ingestion_service import ingest_document


router = APIRouter(prefix="/api/documents", tags=["Documents"])
MAX_FILE_SIZE = 10 * 1024 * 1024
BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIRECTORY = BASE_DIR / "uploads"
UPLOAD_DIRECTORY.mkdir(parents=True, exist_ok=True)


class TextDocumentRequest(BaseModel):
    title: str = Field(default="Pasted study notes", min_length=1, max_length=255)
    text: str = Field(min_length=20, max_length=500000)


@router.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="PDF must be 10 MB or smaller.")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid PDF.")

    temp_path = None
    stored_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as temp_file:
            temp_file.write(content)
            temp_path = temp_file.name

        pages = extract_pdf_text(temp_path)
        readable_pages = [page for page in pages if page["text"].strip()]
        if not readable_pages:
            raise HTTPException(status_code=422, detail="No readable text found. This PDF may be scanned.")

        stored_path = UPLOAD_DIRECTORY / f"{uuid4()}.pdf"
        stored_path.write_bytes(content)

        ingestion_result = ingest_document(
            readable_pages,
            filename=file.filename,
            file_path=str(stored_path),
            file_type="pdf",
        )
        if ingestion_result["duplicate"]:
            stored_path.unlink(missing_ok=True)

        connection = get_connection()
        try:
            document = connection.execute(
                "SELECT * FROM documents WHERE id = ?",
                (ingestion_result["document_id"],),
            ).fetchone()
        finally:
            connection.close()

        return {
            "document_id": document["id"],
            "filename": document["filename"],
            "total_pages": document["total_pages"],
            "total_chunks": ingestion_result["total_chunks"],
            "message": "Duplicate document returned." if ingestion_result["duplicate"] else "PDF uploaded and stored successfully.",
            "duplicate": ingestion_result["duplicate"],
            "pages": readable_pages,
        }
    except HTTPException:
        raise
    except Exception as error:
        if stored_path and stored_path.exists():
            stored_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail=f"Could not process this PDF: {error}") from error
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@router.post("/text")
def upload_text(request: TextDocumentRequest):
    text = request.text.strip()
    pages = [{"page": 1, "text": text}]
    try:
        result = ingest_document(
            pages,
            filename=request.title,
            file_path=None,
            file_type="text",
            text_override=text,
        )
        connection = get_connection()
        try:
            document = connection.execute(
                "SELECT * FROM documents WHERE id = ?",
                (result["document_id"],),
            ).fetchone()
        finally:
            connection.close()
        return {
            "document_id": document["id"],
            "filename": document["filename"],
            "total_pages": 1,
            "total_chunks": result["total_chunks"],
            "duplicate": result["duplicate"],
            "pages": pages,
            "message": "Text notes stored successfully.",
        }
    except Exception as error:
        raise HTTPException(status_code=422, detail=f"Could not store text notes: {error}") from error


@router.get("")
def list_documents():
    connection = get_connection()
    try:
        rows = connection.execute(
            "SELECT id, filename, file_type, total_pages, processing_status, created_at FROM documents ORDER BY created_at DESC"
        ).fetchall()
        result = []
        for row in rows:
            chunk_count = connection.execute(
                "SELECT COUNT(*) AS count FROM chunks WHERE document_id = ?",
                (row["id"],),
            ).fetchone()["count"]
            topic_count = connection.execute(
                "SELECT COUNT(*) AS count FROM topics WHERE document_id = ?",
                (row["id"],),
            ).fetchone()["count"]
            result.append({
                **dict(row),
                "total_chunks": chunk_count,
                "topic_count": topic_count,
            })
        return {"documents": result}
    finally:
        connection.close()


@router.get("/{document_id}/topics")
def get_topics(document_id: str):
    connection = get_connection()
    try:
        document = connection.execute("SELECT id FROM documents WHERE id = ?", (document_id,)).fetchone()
        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")
        rows = connection.execute(
            "SELECT id, name FROM topics WHERE document_id = ? ORDER BY name",
            (document_id,),
        ).fetchall()
        return {"topics": [dict(row) for row in rows]}
    finally:
        connection.close()


@router.get("/{document_id}")
def get_document(document_id: str):
    connection = get_connection()
    try:
        row = connection.execute(
            """
            SELECT id, filename, file_type, total_pages, processing_status,
                   created_at, extracted_text
            FROM documents WHERE id = ?
            """,
            (document_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Document not found.")

        topics = connection.execute(
            "SELECT id, name FROM topics WHERE document_id = ? ORDER BY name",
            (document_id,),
        ).fetchall()
        chunk_count = connection.execute(
            "SELECT COUNT(*) AS count FROM chunks WHERE document_id = ?",
            (document_id,),
        ).fetchone()["count"]

        text = row["extracted_text"]
        if row["file_type"] == "pdf":
            matches = list(re.finditer(r"(?m)^\[PAGE (\d+)\]\s*\n", text))
            pages = []
            for index, match in enumerate(matches):
                end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
                page_text = text[match.end():end].strip()
                if page_text:
                    pages.append({"page": int(match.group(1)), "text": page_text})
        else:
            pages = [{"page": 1, "text": text}]

        return {
            "document_id": row["id"],
            "filename": row["filename"],
            "file_type": row["file_type"],
            "total_pages": row["total_pages"],
            "processing_status": row["processing_status"],
            "created_at": row["created_at"],
            "total_chunks": chunk_count,
            "topics": [dict(topic) for topic in topics],
            "pages": pages,
        }
    finally:
        connection.close()


@router.delete("/{document_id}")
def delete_document(document_id: str):
    connection = get_connection()
    try:
        row = connection.execute(
            "SELECT file_path FROM documents WHERE id = ?",
            (document_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Document not found.")

        file_path = row["file_path"]
        connection.execute("DELETE FROM documents WHERE id = ?", (document_id,))
        connection.commit()
    finally:
        connection.close()

    delete_document_vectors(document_id)
    if file_path:
        path = Path(file_path)
        if path.exists():
            path.unlink()

    return {"message": "Document and associated learning data deleted."}
