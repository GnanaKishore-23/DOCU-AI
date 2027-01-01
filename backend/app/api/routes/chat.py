import json
import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.session import get_db, get_session_factory
from app.models.conversation import Conversation
from app.models.document import Document
from app.models.message import Message
from app.models.user import User
from app.schemas.chat import ChatRequest, ConversationResponse, MessageResponse
from app.services.rag_service import stream_answer_question

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/conversations", response_model=list[ConversationResponse])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.created_at.desc(), Conversation.id.desc())
        .all()
    )


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[MessageResponse],
)
def list_conversation_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    return (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .all()
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    db.delete(conversation)
    db.commit()
    return {"message": "Conversation deleted successfully"}


@router.post("/ask")
def ask_question(
    data: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    question = data.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    requested_ids = set(data.document_ids)
    if len(requested_ids) != len(data.document_ids):
        raise HTTPException(
            status_code=400,
            detail="Duplicate document IDs are not allowed.",
        )

    documents = (
        db.query(Document)
        .filter(
            Document.id.in_(requested_ids),
            Document.user_id == current_user.id,
            Document.status == "ready",
        )
        .all()
    )

    permitted_ids = {document.id for document in documents}
    if permitted_ids != requested_ids:
        raise HTTPException(
            status_code=403,
            detail="One or more documents are unavailable.",
        )

    # Resolve or create a conversation so chat history persists cleanly.
    conversation: Conversation | None = None
    if data.conversation_id is not None:
        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.id == data.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
    else:
        title = question[:80] + ("..." if len(question) > 80 else "")
        conversation = Conversation(user_id=current_user.id, title=title)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    conversation_id = conversation.id
    db.add(Message(conversation_id=conversation_id, role="user", content=question))
    db.commit()

    document_names = {document.id: document.filename for document in documents}

    def event_stream():
        assistant_parts: list[str] = []

        yield (
            json.dumps(
                {"type": "conversation", "conversation_id": conversation_id},
                ensure_ascii=False,
            )
            + "\n"
        )

        try:
            for event in stream_answer_question(
                question=question,
                document_ids=list(permitted_ids),
                document_names=document_names,
            ):
                if event.get("type") == "token" and event.get("content"):
                    assistant_parts.append(str(event["content"]))

                yield json.dumps(event, ensure_ascii=False) + "\n"
        except Exception:
            logger.exception("Streaming chat failed.")
            yield (
                json.dumps(
                    {
                        "type": "error",
                        "message": "An internal error occurred while generating the answer.",
                    }
                )
                + "\n"
            )
        finally:
            if assistant_parts:
                save_db = get_session_factory()()
                try:
                    save_db.add(
                        Message(
                            conversation_id=conversation_id,
                            role="assistant",
                            content="".join(assistant_parts),
                        )
                    )
                    save_db.commit()
                except Exception:
                    save_db.rollback()
                    logger.exception(
                        "Failed to persist assistant message for conversation id=%s",
                        conversation_id,
                    )
                finally:
                    save_db.close()

    return StreamingResponse(
        event_stream(),
        media_type="application/x-ndjson",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
