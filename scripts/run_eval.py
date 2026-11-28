import asyncio
import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from backend.app.db.client import connect_to_mongo, close_mongo_connection, get_database
from backend.app.eval.evaluator import run_evaluation_suite

async def main():
    await connect_to_mongo()
    db = get_database()

    # Find first workspace
    ws = await db["workspaces"].find_one({})
    if not ws:
        print("Error: No workspaces found. Please run the backend and upload sample documents first.")
        await close_mongo_connection()
        return

    ws_id = str(ws["_id"])
    print(f"Running evaluation suite against workspace: {ws.get('name')} (ID: {ws_id})...")
    
    result = await run_evaluation_suite(workspace_id=ws_id)
    summary = result["summary"]

    print("\n" + "=" * 60)
    print("           GROUNDWORK RAG EVALUATION SUITE RESULTS           ")
    print("=" * 60)
    print(f"Total Test Cases:               {summary['total_cases']}")
    print(f"Retrieval Hit Rate:             {summary['retrieval_hit_rate']}%")
    print(f"Average Answer Relevance:       {summary['avg_answer_relevance']} / 5.0")
    print(f"Citation Accuracy:              {summary['citation_accuracy']}%")
    print(f"Grounding Refusal Accuracy:     {summary['insufficient_info_accuracy']}%")
    print("=" * 60)

    print("\nCase-by-case breakdown:")
    for i, r in enumerate(result["results"], 1):
        status_icon = "PASS" if r["retrieval_hit"] and r["answer_relevance_score"] >= 3.5 else "WARN"
        print(f"[{i:02d}] [{status_icon}] Q: {r['question']}")
        print(f"     Score: {r['answer_relevance_score']}/5 | Citations: {'Valid' if r['citation_correct'] else 'Mismatch'}")
        print(f"     A: {r['generated_answer'][:120]}...\n")

    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(main())
