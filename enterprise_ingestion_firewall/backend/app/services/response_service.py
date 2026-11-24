from collections.abc import Iterable

from groq import Groq

from app.config import GROQ_API_KEY, GROQ_MODEL
from app.schemas.ingestion import IngestionResult
from app.utils.token_counter import record_usage


def _messages(result: IngestionResult, history: list[dict], current_message: str) -> list[dict]:
    return [
        {
            "role": "system",
            "content": (
                "You are a concise customer-support assistant. "
                f"The message was classified as {result.intent}, with {result.risk_profile} risk "
                f"and {result.priority} priority. {result.summary}"
            ),
        },
        *history,
        {"role": "user", "content": current_message},
    ]


def generate_response(
    result: IngestionResult,
    history: list[dict] | None = None,
    current_message: str = "",
    usage: dict | None = None,
) -> str:
    if not GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is missing.")
    completion = Groq(api_key=GROQ_API_KEY).chat.completions.create(
        model=GROQ_MODEL,
        messages=_messages(result, history or [], current_message),
        temperature=0.2,
    )
    record_usage(usage, getattr(completion, "usage", None), current_message, "")
    return completion.choices[0].message.content or ""


def stream_response(
    result: IngestionResult,
    history: list[dict] | None = None,
    current_message: str = "",
    usage: dict | None = None,
) -> Iterable[str]:
    if not GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY is missing.")
    stream = Groq(api_key=GROQ_API_KEY).chat.completions.create(
        model=GROQ_MODEL,
        messages=_messages(result, history or [], current_message),
        temperature=0.2,
        stream=True,
    )
    usage.pop("input_tokens", None) if usage is not None else None
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content