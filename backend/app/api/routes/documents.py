import asyncio
import logging
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.database.session import get_db
from app.models.document import Document
from app.models.user import User
from app.services.ingestion_service import ingest_document
from app.services.vector_service import delete_document_vectors

router = APIRouter()
logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {
    ".pdf",
    ".docx",
    ".pptx",
    ".xlsx",
    ".xls",
    ".csv",
    ".txt",
    ".md",
}

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
OLE_MAGIC = bytes.fromhex("D0CF11E0A1B11AE1")


def _write_file(file_path: str, contents: bytes) -> None:
    with open(file_path, "wb") as output_file:
        output_file.write(contents)


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Please select a file.")

    original_filename = Path(file.filename).name
    extension = Path(original_filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported file format. "
                "Upload PDF, DOCX, PPTX, XLSX, XLS, CSV, TXT or MD files."
            ),
        )

    upload_dir = get_settings().UPLOAD_DIR
    os.makedirs(upload_dir, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{extension}"
    file_path = os.path.join(upload_dir, stored_name)

    try:
        contents = await file.read(MAX_FILE_SIZE + 1)

        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Maximum file size is 20 MB.",
            )

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty.",
            )

        if extension == ".pdf" and not contents.startswith(b"%PDF-"):
            raise HTTPException(status_code=400, detail="Invalid PDF file.")

        if extension in {".docx", ".pptx", ".xlsx"} and not contents.startswith(b"PK"):
            raise HTTPException(status_code=400, detail="Invalid Office document.")

        if extension == ".xls" and not contents.startswith(OLE_MAGIC):
            raise HTTPException(status_code=400, detail="Invalid XLS file.")

        await asyncio.to_thread(_write_file, file_path, contents)
    finally:
        await file.close()

    document = Document(
        filename=original_filename,
        file_path=file_path,
        user_id=current_user.id,
        status="processing",
    )

    try:
        db.add(document)
        db.commit()
        db.refresh(document)
    except Exception as exc:
        db.rollback()
        logger.exception("Failed to save document metadata for %s", original_filename)
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(
            status_code=500,
            detail="Could not save document information.",
        ) from exc

    try:
        result = await asyncio.to_thread(ingest_document, file_path, document.id)
        document.total_pages = result["pages"]
        document.status = "ready"
        db.commit()

        return {
            "message": "Document uploaded successfully",
            "document_id": document.id,
            "filename": document.filename,
            "pages": result["pages"],
            "chunks": result["chunks"],
            "status": "ready",
        }
    except Exception as exc:
        db.rollback()
        logger.exception(
            "Document ingestion failed for id=%s filename=%s",
            document.id,
            original_filename,
        )
        document.status = "failed"
        db.commit()

        raise HTTPException(
            status_code=422,
            detail="Document processing failed. Check the backend logs for details.",
        ) from exc


@router.get("/")
def list_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    documents = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
        .all()
    )

    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "pages": doc.total_pages,
            "status": doc.status,
            "created_at": doc.created_at,
        }
        for doc in documents
    ]


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = (
        db.query(Document)
        .filter(
            Document.id == document_id,
            Document.user_id == current_user.id,
        )
        .first()
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    file_path = document.file_path
    doc_id = document.id

    # Commit the database deletion first so a DB error never destroys files/vectors.
    try:
        db.delete(document)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Failed to delete document record id=%s", doc_id)
        raise HTTPException(
            status_code=500,
            detail="Could not delete document.",
        ) from exc

    try:
        delete_document_vectors(doc_id)
    except Exception:
        logger.exception("Failed to delete vectors for document id=%s", doc_id)

    if file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            logger.exception("Failed to remove file %s for document id=%s", file_path, doc_id)

    return {"message": "Document deleted successfully"}
