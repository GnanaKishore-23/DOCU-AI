
import json
import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.models.document import Document
from app.schemas.chat import ChatRequest
from app.api.dependencies import get_current_user

from app.services.rag_service import stream_answer_question


router = APIRouter()

logger = logging.getLogger(__name__)


@router.post("/ask")
def ask_question(
    data: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Validate question
    question = data.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    # Validate selected documents
    if not data.document_ids:
        raise HTTPException(
            status_code=400,
            detail="Select at least one document."
        )

    # Remove duplicate document IDs
    requested_ids = set(data.document_ids)

    if len(requested_ids) != len(data.document_ids):
        raise HTTPException(
            status_code=400,
            detail="Duplicate document IDs are not allowed."
        )

    # Verify document ownership and processing status
    documents = db.query(Document).filter(
        Document.id.in_(requested_ids),
        Document.user_id == current_user.id,
        Document.status == "ready"
    ).all()

    permitted_ids = {
        document.id
        for document in documents
    }

    if permitted_ids != requested_ids:
        raise HTTPException(
            status_code=403,
            detail="One or more documents are unavailable."
        )

    # Map document IDs to filenames
    document_names = {
        document.id: document.filename
        for document in documents
    }

    # Generate streaming events
    def event_stream():

        try:

            for event in stream_answer_question(
                question=question,
                document_ids=list(permitted_ids),
                document_names=document_names
            ):

                yield (
                    json.dumps(
                        event,
                        ensure_ascii=False
                    ) + "\n"
                )

        except Exception:

            logger.exception(
                "Streaming chat failed."
            )

            yield (
                json.dumps({
                    "type": "error",
                    "message": (
                        "An internal error occurred "
                        "while generating the answer."
                    )
                }) + "\n"
            )

    return StreamingResponse(
        event_stream(),
        media_type="application/x-ndjson",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )
