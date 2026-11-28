import time
from typing import List, Dict, Any, AsyncGenerator, Optional
from backend.app.core.config import settings
from backend.app.providers.base import LLMProvider, LLMAPIError

class OpenAIProvider(LLMProvider):
    """
    OpenAI provider implementation for swappability (demonstrating clean architecture).
    """
    def __init__(self):
        self.api_key = settings.OPENAI_API_KEY
        self.model = "gpt-4o-mini"
        self.embedding_model = "text-embedding-3-small"

    async def embed(self, texts: List[str]) -> List[List[float]]:
        if not self.api_key:
            raise LLMAPIError("OpenAI API key not configured. Set OPENAI_API_KEY to use OpenAI provider.")
        # In a full deployment, invokes openai.AsyncOpenAI.embeddings.create
        raise NotImplementedError("OpenAI provider stubbed. Configure Gemini as the active provider.")

    async def generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.api_key:
            raise LLMAPIError("OpenAI API key not configured.")
        raise NotImplementedError("OpenAI provider stubbed.")

    async def stream_generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        if not self.api_key:
            raise LLMAPIError("OpenAI API key not configured.")
        yield "OpenAI provider is configured as a swappable interface."
