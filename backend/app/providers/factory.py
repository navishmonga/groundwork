from backend.app.core.config import settings
from backend.app.providers.base import LLMProvider
from backend.app.providers.gemini_provider import GeminiProvider
from backend.app.providers.openai_provider import OpenAIProvider
from backend.app.providers.anthropic_provider import AnthropicProvider

_provider_instance: LLMProvider | None = None

def get_llm_provider() -> LLMProvider:
    global _provider_instance
    if _provider_instance is not None:
        return _provider_instance

    choice = settings.LLM_PROVIDER.lower()
    if choice == "openai":
        _provider_instance = OpenAIProvider()
    elif choice == "anthropic":
        _provider_instance = AnthropicProvider()
    else:
        # Default to GeminiProvider as specified in §7
        _provider_instance = GeminiProvider()

    return _provider_instance
