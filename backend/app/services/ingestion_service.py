import hashlib
import re
from uuid import uuid4

from app.database import get_connection
from app.rag.chunking import create_chunks
from app.rag.vector_store import store_chunks


def extract_topics(pages, limit=8):
    text = "\n".join(page["text"] for page in pages)
    topics = []

    for line in text.splitlines():
        clean = re.sub(r"^\s*(?:\d+[.)]|[-*•])\s*", "", line).strip()
        if 3 <= len(clean) <= 80 and not clean.endswith((".", "!", "?")):
            words = re.findall(r"[A-Za-z][A-Za-z'-]{2,}", clean)
            if 1 <= len(words) <= 12:
                title = clean.title()
                if title not in topics:
                    topics.append(title)
        if len(topics) >= limit:
            break

    if not topics:
        words = re.findall(r"[A-Za-z][A-Za-z'-]{3,}", text.lower())
        common = {}
        for word in words:
            if len(word) > 4:
                common[word] = common.get(word, 0) + 1
        topics = [word.title() for word, _ in sorted(common.items(), key=lambda item: (-item[1], item[0]))[:limit]]

    return topics or ["General"]


def assign_topic(chunk_text, topics):
    lowered = chunk_text.lower()
    matches = [(topic, sum(lowered.count(word.lower()) for word in topic.split())) for topic in topics]
    matches.sort(key=lambda item: item[1], reverse=True)
    return matches[0][0] if matches and matches[0][1] > 0 else topics[0]


def ingest_document(pages, filename, file_path=None, file_type="pdf", text_override=None):
    extracted_text = text_override if text_override is not None else "\n\n".join(
        f"[PAGE {page['page']}]\n{page['text']}" for page in pages
    )
    content_hash = hashlib.sha256(extracted_text.encode("utf-8")).hexdigest()

    connection = get_connection()
    try:
        existing = connection.execute(
            "SELECT id, filename, total_pages FROM documents WHERE content_hash = ?",
            (content_hash,)
        ).fetchone()
        if existing:
            return {
                "document_id": existing["id"],
                "total_chunks": connection.execute(
                    "SELECT COUNT(*) AS count FROM chunks WHERE document_id = ?",
                    (existing["id"],),
                ).fetchone()["count"],
                "duplicate": True,
            }

        document_id = str(uuid4())
        chunks = create_chunks(pages, document_id)
        if not chunks:
            raise ValueError("No text chunks were created.")

        topics = extract_topics(pages)
        for chunk in chunks:
            topic = assign_topic(chunk.page_content, topics)
            chunk.metadata["topic"] = topic

        connection.execute(
            """
            INSERT INTO documents (
                id, filename, file_path, file_type, content_hash,
                extracted_text, total_pages, processing_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'completed')
            """,
            (document_id, filename, file_path, file_type, content_hash, extracted_text, len(pages)),
        )

        for topic in topics:
            connection.execute(
                "INSERT OR IGNORE INTO topics (id, document_id, name) VALUES (?, ?, ?)",
                (str(uuid4()), document_id, topic),
            )

        for index, chunk in enumerate(chunks):
            connection.execute(
                """
                INSERT INTO chunks (id, document_id, page_number, chunk_index, content, topic)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    chunk.metadata["chunk_id"],
                    document_id,
                    chunk.metadata["page_number"],
                    index,
                    chunk.page_content,
                    chunk.metadata["topic"],
                ),
            )
        connection.commit()
    finally:
        connection.close()

    total_chunks = store_chunks(chunks, document_id)
    return {"document_id": document_id, "total_chunks": total_chunks, "duplicate": False}
