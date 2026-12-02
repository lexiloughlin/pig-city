"""One small interface over three LLM providers, chosen in .env. Keys are read from the environment only.

    complete(system, user) -> LLMReply(text, model, input_tokens, output_tokens)

Plain HTTPS calls are used so swapping providers needs no code change and no extra SDK.
"""
import time
from dataclasses import dataclass

import requests

from .config import settings


class LLMError(Exception):
    """The provider could not answer. The message is safe to show; it never contains the API key."""


@dataclass(frozen=True)
class LLMReply:
    text: str
    model: str
    input_tokens: int | None = None
    output_tokens: int | None = None


def _post(url: str, headers: dict, body: dict) -> dict:
    last = "no response"
    for attempt in range(3):  # one try plus two retries for rate limits and server errors
        try:
            r = requests.post(url, headers=headers, json=body, timeout=settings.llm_timeout_seconds)
        except requests.RequestException as e:
            last = type(e).__name__
        else:
            if r.status_code < 300:
                return r.json()
            last = f"HTTP {r.status_code}"
            if r.status_code in (400, 401, 403, 404):
                try:
                    detail = r.json().get("error", {})
                    detail = detail.get("message", "") if isinstance(detail, dict) else str(detail)
                except ValueError:
                    detail = ""
                raise LLMError(f"The {settings.llm_provider} API refused the request ({last}). {detail[:200]}".strip())
        time.sleep(1.5 * (attempt + 1))
    raise LLMError(f"The {settings.llm_provider} API did not answer ({last}). Try again in a moment.")


def complete(system: str, user: str, max_tokens: int | None = None) -> LLMReply:
    ok, why = settings.llm_ready()
    if not ok:
        raise LLMError(why)
    limit, model, provider = max_tokens or settings.llm_max_output_tokens, settings.llm_model, settings.llm_provider
    if provider == "openai":
        data = _post("https://api.openai.com/v1/chat/completions", {"Authorization": f"Bearer {settings.openai_api_key}"},
                     {"model": model, "max_completion_tokens": limit,
                      "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]})
        usage = data.get("usage", {})
        return LLMReply(data["choices"][0]["message"]["content"] or "", data.get("model", model), usage.get("prompt_tokens"), usage.get("completion_tokens"))
    if provider == "anthropic":
        data = _post("https://api.anthropic.com/v1/messages", {"x-api-key": settings.anthropic_api_key, "anthropic-version": "2023-06-01"},
                     {"model": model, "max_tokens": limit, "system": system, "messages": [{"role": "user", "content": user}]})
        usage = data.get("usage", {})
        text = "".join(part.get("text", "") for part in data.get("content", []) if part.get("type") == "text")
        return LLMReply(text, data.get("model", model), usage.get("input_tokens"), usage.get("output_tokens"))
    data = _post(settings.ollama_url.rstrip("/") + "/api/chat", {},
                 {"model": model, "stream": False, "options": {"num_predict": limit},
                  "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]})
    return LLMReply(data.get("message", {}).get("content", ""), model, data.get("prompt_eval_count"), data.get("eval_count"))
