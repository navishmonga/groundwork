from typing import Protocol, List, Dict, Any, AsyncGenerator, Optional

class LLMProviderError(Exception):
    """Base exception for LLM provider errors."""
    pass

class LLMTimeoutError(LLMProviderError):
    """Raised when an LLM provider request times out."""
    pass

class LLMRateLimitError(LLMProviderError):
    """Raised when LLM provider rate limits (HTTP 429) are encountered."""
    pass

class LLMAPIError(LLMProviderError):
    """Raised when the LLM provider returns an unexpected API failure."""
    pass

class LLMProvider(Protocol):
    async def embed(self, texts: List[str]) -> List[List[float]]:
        """Generates embedding vectors for a batch of input texts."""
        ...

    async def generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generates a non-streaming completion.
        Returns:
            {
                "content": str,
                "token_usage": {"prompt_tokens": int, "completion_tokens": int},
                "latency_ms": float
            }
        """
        ...

    async def stream_generate(
        self,
        messages: List[Dict[str, str]],
        system_prompt: Optional[str] = None
    ) -> AsyncGenerator[str, None]:
        """Streams generation tokens asynchronously."""
        ...
