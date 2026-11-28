import json
import logging
import re
import time
from pathlib import Path
from typing import List, Dict, Any, AsyncGenerator, Tuple, Optional

from backend.app.core.config import settings
from backend.app.models.schemas import CitationItem
from backend.app.providers.factory import get_llm_provider
from backend.app.rag.context_builder import build_context_block

logger = logging.getLogger("groundwork.rag.generator")

def load_prompt_templates() -> Tuple[str, str]:
    system_path = settings.PROMPTS_DIR / "system.md"
    rag_path = settings.PROMPTS_DIR / "rag_answer.md"

    system_prompt = system_path.read_text(encoding="utf-8") if system_path.exists() else "You are Groundwork AI."
    rag_prompt = rag_path.read_text(encoding="utf-8") if rag_path.exists() else "Context:\n{context}\n\nQuery:\n{query}"
    return system_prompt, rag_prompt

def extract_citations(answer: str, source_map: Dict[int, Dict[str, Any]]) -> List[CitationItem]:
    """
    Extracts citation tags like [1], [2], [1, 2] from answer text and resolves them to source chunks.
    If no inline citations are found but the answer is answerable, associates retrieved sources.
    """
    # Find all citation brackets e.g. [1], [2], [1, 3]
    matches = re.findall(r"\[(\d+(?:,\s*\d+)*)\]", answer)
    cited_indices = set()
    for match in matches:
        nums = [int(n.strip()) for n in match.split(",") if n.strip().isdigit()]
        cited_indices.update(nums)

    citations: List[CitationItem] = []
    # If the answer is an "insufficient info" response, citations shouldn't be claimed
    if "don't have enough information" in answer.lower():
        return []

    # Map matched source indices to CitationItems
    for idx in sorted(cited_indices):
        if idx in source_map:
            meta = source_map[idx]
            citations.append(CitationItem(
                document_id=meta["document_id"],
                filename=meta["filename"],
                chunk_id=meta["chunk_id"],
                page_number=meta.get("page_number"),
                section=meta.get("section"),
                excerpt=meta["excerpt"]
            ))

    # If the model didn't emit [1] explicitly but provided an answer, link the top 1-2 chunks
    if not citations and source_map and "insufficient" not in answer.lower():
        for idx in sorted(source_map.keys())[:2]:
            meta = source_map[idx]
            citations.append(CitationItem(
                document_id=meta["document_id"],
                filename=meta["filename"],
                chunk_id=meta["chunk_id"],
                page_number=meta.get("page_number"),
                section=meta.get("section"),
                excerpt=meta["excerpt"]
            ))

    return citations

async def generate_grounded_answer(
    query: str,
    retrieved_chunks: List[Dict[str, Any]],
    conversation_history: Optional[List[Dict[str, str]]] = None
) -> Dict[str, Any]:
    """
    Executes grounded RAG generation:
    1. Formats context block.
    2. Builds grounded prompt.
    3. Calls LLM provider.
    4. Extracts structured citations.
    """
    system_template, rag_template = load_prompt_templates()
    context_str, source_map = build_context_block(retrieved_chunks)

    user_prompt = rag_template.format(context=context_str, query=query)
    messages = []
    if conversation_history:
        messages.extend(conversation_history[-4:])  # Keep recent history
    messages.append({"role": "user", "content": user_prompt})

    provider = get_llm_provider()
    res = await provider.generate(messages, system_prompt=system_template)
    
    answer_text = res["content"]
    citations = extract_citations(answer_text, source_map)

    return {
        "content": answer_text,
        "citations": [c.model_dump() for c in citations],
        "token_usage": res["token_usage"],
        "latency_ms": res["latency_ms"]
    }

async def stream_grounded_answer(
    query: str,
    retrieved_chunks: List[Dict[str, Any]],
    conversation_history: Optional[List[Dict[str, str]]] = None
) -> AsyncGenerator[str, None]:
    """
    Streams SSE tokens from LLM provider, followed by an end-of-stream event
    carrying citations, latency, and token metrics.
    """
    start_time = time.perf_counter()
    system_template, rag_template = load_prompt_templates()
    context_str, source_map = build_context_block(retrieved_chunks)

    user_prompt = rag_template.format(context=context_str, query=query)
    messages = []
    if conversation_history:
        messages.extend(conversation_history[-4:])
    messages.append({"role": "user", "content": user_prompt})

    provider = get_llm_provider()
    accumulated_text = []

    try:
        async for token in provider.stream_generate(messages, system_prompt=system_template):
            accumulated_text.append(token)
            # Yield SSE data line with json payload
            payload = json.dumps({"type": "token", "content": token})
            yield f"data: {payload}\n\n"
    except Exception as e:
        logger.error(f"Error during stream generation: {e}")
        err_payload = json.dumps({"type": "error", "message": str(e)})
        yield f"data: {err_payload}\n\n"
        return

    full_answer = "".join(accumulated_text)
    latency_ms = (time.perf_counter() - start_time) * 1000
    citations = extract_citations(full_answer, source_map)
    
    # Calculate token counts
    prompt_tokens = len(user_prompt) // 4
    completion_tokens = len(full_answer) // 4

    meta_payload = json.dumps({
        "type": "done",
        "full_content": full_answer,
        "citations": [c.model_dump() for c in citations],
        "token_usage": {
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "estimated": True
        },
        "latency_ms": round(latency_ms, 2)
    })

    yield f"data: {meta_payload}\n\n"
