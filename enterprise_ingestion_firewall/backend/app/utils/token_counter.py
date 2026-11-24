from typing import Any


def estimate_tokens(text: str) -> int:
    if not text:
        return 0
    return max(1, (len(text.encode("utf-8")) + 3) // 4)


def record_usage(
    usage: dict[str, Any] | None,
    completion_usage: Any,
    input_text: str,
    output_text: str,
) -> None:
    if usage is None:
        return

    input_tokens = getattr(completion_usage, "prompt_tokens", 0) if completion_usage else 0
    output_tokens = getattr(completion_usage, "completion_tokens", 0) if completion_usage else 0
    estimated = not bool(completion_usage)

    if estimated:
        input_tokens = estimate_tokens(input_text)
        output_tokens = estimate_tokens(output_text)

    usage.update(
        {
            "input_tokens": int(input_tokens or 0),
            "output_tokens": int(output_tokens or 0),
            "estimated": estimated,
        }
    )