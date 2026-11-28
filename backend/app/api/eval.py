import logging
from typing import List, Dict, Any
from bson import ObjectId
from fastapi import APIRouter, HTTPException, status, Depends

from backend.app.db.client import get_database
from backend.app.api.deps import get_current_user, get_user_workspace
from backend.app.models.schemas import EvalRunResponse, EvalCaseSchema
from backend.app.eval.evaluator import run_evaluation_suite

logger = logging.getLogger("groundwork.api.eval")
router = APIRouter(prefix="/eval", tags=["Evaluation"])

@router.post("/run", response_model=EvalRunResponse)
async def trigger_eval_run(
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    """
    Executes the evaluation suite on the current workspace documents.
    """
    run_doc = await run_evaluation_suite(workspace_id=workspace["id"])
    return EvalRunResponse(
        id=run_doc["id"],
        run_at=run_doc["run_at"],
        results=run_doc["results"],
        summary=run_doc["summary"]
    )

@router.get("/runs/latest", response_model=EvalRunResponse)
async def get_latest_eval_run(
    user: dict = Depends(get_current_user),
    workspace: dict = Depends(get_user_workspace)
):
    db = get_database()
    latest = await db["eval_runs"].find_one(
        {"workspace_id": workspace["id"]},
        sort=[("run_at", -1)]
    )

    if not latest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No evaluation runs found for this workspace yet."
        )


    return EvalRunResponse(
        id=str(latest["_id"]),
        run_at=latest["run_at"],
        results=latest.get("results", []),
        summary=latest.get("summary", {})
    )

@router.get("/cases", response_model=List[EvalCaseSchema])
async def list_eval_cases(user: dict = Depends(get_current_user)):
    db = get_database()
    cases = await db["eval_cases"].find({}).to_list(length=100)
    return [
        EvalCaseSchema(
            id=str(c["_id"]),
            question=c["question"],
            expected_answer=c["expected_answer"],
            expected_document_id=c.get("expected_document_id"),
            category=c.get("category", "general")
        )
        for c in cases
    ]
