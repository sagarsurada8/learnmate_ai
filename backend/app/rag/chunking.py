
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document


def create_chunks(pages, document_id):
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=800,
        chunk_overlap=150,
        separators=["\n\n", "\n", ". ", " ", ""]
    )

    chunks = []

    for page in pages:
        page_document = Document(
            page_content=page["text"],
            metadata={
                "document_id": document_id,
                "page_number": page["page"],
                "page": page["page"],
                "topic": "General"
            }
        )

        page_chunks = splitter.split_documents([page_document])
        for chunk_index, chunk in enumerate(page_chunks, start=len(chunks)):
            chunk.metadata["chunk_id"] = f"{document_id}_chunk_{chunk_index}"
            chunk.metadata["chunk_index"] = chunk_index
            chunks.append(chunk)

    return chunks
