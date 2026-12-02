"""Settings come from environment variables (or a local .env file). Nothing secret lives in the code."""
import os
from dataclasses import dataclass
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
except ImportError:  # python-dotenv is optional; real environment variables still work
    pass


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    db_host: str = os.getenv("DB_HOST", "localhost")
    db_port: int = _int("DB_PORT", 3306)
    db_name: str = os.getenv("DB_NAME", "pig_city")
    db_user: str = os.getenv("DB_USER", "root")
    db_password: str = os.getenv("DB_PASSWORD", "")
    # SQL Chat runs ONLY as this read-only account. If it is not set, SQL Chat stays off.
    chat_db_user: str = os.getenv("CHAT_DB_USER", "")
    chat_db_password: str = os.getenv("CHAT_DB_PASSWORD", "")
    llm_provider: str = os.getenv("LLM_PROVIDER", "").lower()   # openai | anthropic | ollama
    llm_model: str = os.getenv("LLM_MODEL", "")
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "")
    ollama_url: str = os.getenv("OLLAMA_URL", "http://localhost:11434")
    llm_max_output_tokens: int = _int("LLM_MAX_OUTPUT_TOKENS", 700)
    llm_timeout_seconds: int = _int("LLM_TIMEOUT_SECONDS", 40)
    chat_max_rows: int = _int("CHAT_MAX_ROWS", 200)
    chat_timeout_ms: int = _int("CHAT_TIMEOUT_MS", 3000)
    chat_requests_per_minute: int = _int("CHAT_REQUESTS_PER_MINUTE", 8)
    chat_requests_per_day: int = _int("CHAT_REQUESTS_PER_DAY", 200)
    # Knowledge assistant (RAG)
    embeddings: str = os.getenv("EMBEDDINGS", "local").lower()   # local | openai | hashing
    openai_embedding_model: str = os.getenv("OPENAI_EMBEDDING_MODEL", "")
    knowledge_dir: str = os.getenv("KNOWLEDGE_DIR", str(Path(__file__).resolve().parents[2] / "knowledge_base"))
    chroma_dir: str = os.getenv("CHROMA_DIR", str(Path(__file__).resolve().parents[1] / ".chroma"))
    rag_top_k: int = _int("RAG_TOP_K", 4)
    rag_min_score: float = float(os.getenv("RAG_MIN_SCORE", "") or 0)   # 0 = use the default for the embedding backend

    def llm_ready(self) -> tuple[bool, str]:
        if self.llm_provider not in ("openai", "anthropic", "ollama"):
            return False, "Set LLM_PROVIDER to openai, anthropic or ollama in .env."
        if not self.llm_model:
            return False, "Set LLM_MODEL in .env to the model you want to use."
        if self.llm_provider == "openai" and not self.openai_api_key:
            return False, "Set OPENAI_API_KEY in .env."
        if self.llm_provider == "anthropic" and not self.anthropic_api_key:
            return False, "Set ANTHROPIC_API_KEY in .env."
        return True, ""

    def chat_db_ready(self) -> tuple[bool, str]:
        if not self.chat_db_user or not self.chat_db_password:
            return False, "Set CHAT_DB_USER and CHAT_DB_PASSWORD in .env to the read-only account (see README)."
        return True, ""


settings = Settings()
