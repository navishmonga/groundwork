import asyncio
import logging
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from bson import ObjectId

from backend.app.core.config import settings
from backend.app.db.client import get_database
from backend.app.models.schemas import EvalSummary, EvalResultItem
from backend.app.rag.retriever import retrieve_chunks
from backend.app.rag.generator import generate_grounded_answer
from backend.app.providers.factory import get_llm_provider

logger = logging.getLogger("groundwork.eval")

async def score_answer_relevance(question: str, expected_answer: str, generated_answer: str) -> float:
    """
    Evaluates answer relevance using LLM-as-judge on a 1.0 to 5.0 scale.
    """
    # Check if expected is unanswerable and generated is unanswerable
    expected_unanswerable = "don't have enough information" in expected_answer.lower() or "insufficient" in expected_answer.lower()
    generated_unanswerable = "don't have enough information" in generated_answer.lower() or "insufficient" in generated_answer.lower()

    if expected_unanswerable and generated_unanswerable:
        return 5.0
    if expected_unanswerable and not generated_unanswerable:
        return 1.0  # Hallucinated answer when it should have refused!
    if not expected_unanswerable and generated_unanswerable:
        return 2.0  # Failed to answer an answerable question

    # Simple similarity heuristic if offline / rapid scoring
    provider = get_llm_provider()
    judge_prompt = f"""You are an unbiased RAG evaluation judge.
Rate the semantic alignment and factual correctness of the GENERATED ANSWER compared to the EXPECTED ANSWER on a scale from 1 to 5.
Scale:
5 = Complete, accurate, fully matches expected facts.
4 = Accurate with minor detail omissions.
3 = Partially accurate, misses important points.
2 = Mostly inaccurate or vague.
1 = Completely wrong, fabricated facts, or hallucination.

Question: {question}
Expected Answer: {expected_answer}
Generated Answer: {generated_answer}

Respond ONLY with a single numeric number between 1 and 5 (e.g. 4.5 or 5)."""

    try:
        res = await provider.generate([{"role": "user", "content": judge_prompt}])
        text = res["content"].strip()
        # Parse float
        import re
        nums = re.findall(r"\b([1-5](?:\.\d+)?)\b", text)
        if nums:
            return min(5.0, max(1.0, float(nums[0])))
    except Exception as e:
        logger.warning(f"Judge prompt scoring failed ({e}), using word-overlap fallback.")

    # Fallback word overlap metric
    exp_words = set(w.lower() for w in expected_answer.split() if len(w) > 3)
    gen_words = set(w.lower() for w in generated_answer.split() if len(w) > 3)
    if not exp_words:
        return 4.0
    overlap = len(exp_words.intersection(gen_words)) / len(exp_words)
    return round(1.0 + overlap * 4.0, 1)

async def run_evaluation_suite(workspace_id: str) -> Dict[str, Any]:
    """
    Executes the full evaluation suite across all seeded eval_cases in the database.
    """
    db = get_database()
    cases_cursor = db["eval_cases"].find({})
    cases = await cases_cursor.to_list(length=100)

    if not cases:
        return {
            "id": "none",
            "run_at": datetime.now(timezone.utc),
            "results": [],
            "summary": {
                "total_cases": 0,
                "retrieval_hit_rate": 0.0,
                "avg_answer_relevance": 0.0,
                "citation_accuracy": 0.0,
                "insufficient_info_accuracy": 0.0
            }
        }

    results: List[EvalResultItem] = []
    retrieval_hits = 0
    citation_hits = 0
    relevance_scores: List[float] = []
    insufficient_hits = 0
    unanswerable_cases = 0

    for case in cases:
        case_id = str(case["_id"])
        question = case["question"]
        expected_answer = case["expected_answer"]
        expected_doc_id = case.get("expected_document_id")

        # 1. Retrieve top-5 chunks
        chunks = await retrieve_chunks(query=question, workspace_id=workspace_id, top_k=5)
        retrieved_chunk_ids = [c["id"] for c in chunks]
        retrieved_doc_ids = [c["document_id"] for c in chunks]

        # Check retrieval hit
        is_hit = False
        if expected_doc_id:
            is_hit = expected_doc_id in retrieved_doc_ids
        elif not expected_doc_id:
            # If it's deliberately unanswerable (no expected doc), retrieval hit is not applicable or considered True
            is_hit = True

        if is_hit:
            retrieval_hits += 1

        # 2. Generate answer
        answer_result = await generate_grounded_answer(query=question, retrieved_chunks=chunks)
        gen_answer = answer_result["content"]
        citations = answer_result["citations"]

        # Check citation accuracy
        citation_correct = False
        if expected_doc_id:
            citation_correct = any(c.get("document_id") == expected_doc_id for c in citations)
        else:
            # If unanswerable, correct citations = NO citations emitted
            citation_correct = len(citations) == 0

        if citation_correct:
            citation_hits += 1

        # Check insufficient info path
        is_unanswerable = "don't have enough information" in expected_answer.lower() or not expected_doc_id
        insufficient_detected = "don't have enough information" in gen_answer.lower() or "insufficient" in gen_answer.lower()

        if is_unanswerable:
            unanswerable_cases += 1
            if insufficient_detected:
                insufficient_hits += 1

        # 3. Score answer relevance (1-5)
        rel_score = await score_answer_relevance(question, expected_answer, gen_answer)
        relevance_scores.append(rel_score)

        results.append(EvalResultItem(
            case_id=case_id,
            question=question,
            expected_answer=expected_answer,
            generated_answer=gen_answer,
            retrieved_chunk_ids=retrieved_chunk_ids,
            retrieval_hit=is_hit,
            answer_relevance_score=rel_score,
            citation_correct=citation_correct,
            insufficient_info_detected=insufficient_detected
        ))

        # Small delay between cases to respect Gemini rate limits
        await asyncio.sleep(0.3)

    total = len(cases)
    retrieval_hit_rate = round((retrieval_hits / total) * 100, 1) if total else 0.0
    citation_accuracy = round((citation_hits / total) * 100, 1) if total else 0.0
    avg_relevance = round(sum(relevance_scores) / total, 2) if total else 0.0
    insufficient_accuracy = round((insufficient_hits / unanswerable_cases) * 100, 1) if unanswerable_cases else 100.0

    summary = EvalSummary(
        total_cases=total,
        retrieval_hit_rate=retrieval_hit_rate,
        avg_answer_relevance=avg_relevance,
        citation_accuracy=citation_accuracy,
        insufficient_info_accuracy=insufficient_accuracy
    )

    run_doc = {
        "run_at": datetime.now(timezone.utc),
        "workspace_id": workspace_id,
        "results": [r.model_dump() for r in results],
        "summary": summary.model_dump()
    }
    insert_res = await db["eval_runs"].insert_one(run_doc)
    run_doc["id"] = str(insert_res.inserted_id)

    return run_doc
