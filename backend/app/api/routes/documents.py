
import os
import uuid

from pathlib import Path

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.models.document import Document

from app.api.dependencies import get_current_user
from app.core.config import settings

from app.services.ingestion_service import ingest_document
from app.services.vector_service import delete_document_vectors


router = APIRouter()

# Supported modern and text-based file formats
ALLOWED_EXTENSIONS = {
    ".pdf",
    ".docx",
    ".pptx",
    ".xlsx",
    ".xls",
    ".csv",
    ".txt",
    ".md"
}

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Please select a file."
        )

    original_filename = Path(file.filename).name
    extension = Path(original_filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported file format. "
                "Upload PDF, DOCX, PPTX, XLSX, XLS, "
                "CSV, TXT or MD files."
            )
        )

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    stored_name = f"{uuid.uuid4().hex}{extension}"

    file_path = os.path.join(
        settings.UPLOAD_DIR,
        stored_name
    )

    try:
        contents = await file.read(MAX_FILE_SIZE + 1)

        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Maximum file size is 20 MB."
            )

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        # Basic file signature validation for binary formats
        if extension == ".pdf" and not contents.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file."
            )

        if extension in {".docx", ".pptx", ".xlsx"}:
            if not contents.startswith(b"PK"):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid Office document."
                )

        if extension == ".xls":
            if not contents.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid XLS file."
                )

        with open(file_path, "wb") as output_file:
            output_file.write(contents)

    finally:
        await file.close()

    document = Document(
        filename=original_filename,
        file_path=file_path,
        user_id=current_user.id,
        status="processing"
    )

    try:
        db.add(document)
        db.commit()
        db.refresh(document)

    except Exception:
        db.rollback()

        if os.path.exists(file_path):
            os.remove(file_path)

        raise HTTPException(
            status_code=500,
            detail="Could not save document information."
        )

    try:
        result = ingest_document(
            file_path,
            document.id
        )

        document.total_pages = result["pages"]
        document.status = "ready"

        db.commit()

        return {
            "message": "Document uploaded successfully",
            "document_id": document.id,
            "filename": document.filename,
            "pages": result["pages"],
            "chunks": result["chunks"],
            "status": "ready"
        }

    except Exception:
        db.rollback()

        document.status = "failed"
        db.commit()

        # Keep the uploaded file for troubleshooting.
        raise HTTPException(
            status_code=422,
            detail=(
                "Document processing failed. "
                "Check the backend terminal for details."
            )
        )


@router.get("/")
def list_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    documents = db.query(Document).filter(
        Document.user_id == current_user.id
    ).order_by(
        Document.created_at.desc()
    ).all()

    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "pages": doc.total_pages,
            "status": doc.status,
            "created_at": doc.created_at
        }
        for doc in documents
    ]


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    document = db.query(Document).filter(
        Document.id == document_id,
        Document.user_id == current_user.id
    ).first()

    if not document:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    delete_document_vectors(document.id)

    if os.path.exists(document.file_path):
        os.remove(document.file_path)

    db.delete(document)
    db.commit()

    return {
        "message": "Document deleted successfully"
    }
