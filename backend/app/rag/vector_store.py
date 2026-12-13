
from pathlib import Path
from langchain_chroma import Chroma

from app.rag.embedding_service import get_embedding_model


BASE_DIR = Path(__file__).resolve().parents[2]
CHROMA_DIRECTORY = BASE_DIR / "chroma_db"


def get_vector_store():
    return Chroma(
        collection_name="learnmate_documents",
        embedding_function=get_embedding_model(),
        persist_directory=str(CHROMA_DIRECTORY)
    )


def store_chunks(chunks, document_id):
    vector_store = get_vector_store()

    chunk_ids = [
        f"{document_id}_chunk_{index}"
        for index in range(len(chunks))
    ]

    vector_store.add_documents(
        documents=chunks,
        ids=chunk_ids
    )

    return len(chunks)


def search_chunks(query, document_id, k=4):
    vector_store = get_vector_store()

    results = vector_store.similarity_search(
        query,
        k=k,
        filter={"document_id": document_id}
    )

    return results


def delete_document_vectors(document_id):
    vector_store = get_vector_store()

    vector_store.delete(
        where={"document_id": document_id}
    )
