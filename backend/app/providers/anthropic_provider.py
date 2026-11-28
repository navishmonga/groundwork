from typing import List, Dict, Any, AsyncGenerator, Optional
from backend.app.core.config import settings
from backend.app.providers.base import LLMProvider, LLMAPIError

class AnthropicProvider(LLMProvider):
    """
    Anthropic Claude provider implementation stub.
    """
    def __init__(self):
        self.api_key = settings.ANTHROPIC_API_KEY
        self.model = "claude-3-5-haiku-20241022"

    async def embed(self, texts: List[str]) -> List[List[float]]:
        # Anthropic does not provide standalone embeddings natively; typically paired with Voyage
        raise NotImplementedError("Anthropic does not offer standalone embeddings; use Gemini or OpenAI for embeddings.")

    async def generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        if not self.api_key:
            raise LLMAPIError("Anthropic API key not configured.")
        raise NotImplementedError("Anthropic provider stubbed.")

    async def stream_generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        if not self.api_key:
            raise LLMAPIError("Anthropic API key not configured.")
        yield "Anthropic provider is configured as a swappable interface."
