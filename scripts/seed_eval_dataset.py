import asyncio
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from backend.app.core.config import settings
from backend.app.db.client import connect_to_mongo, close_mongo_connection, get_database

EVAL_CASES = [
    # --- Answerable Cases: Employee Handbook & Leave Policy ---
    {
        "question": "How many days of paid vacation (PTO) do employees receive each year?",
        "expected_answer": "Full-time employees receive 24 days of paid vacation per calendar year, accrued at the rate of 2.0 days per completed month of active service.",
        "category": "leave_policy"
    },
    {
        "question": "How many unused PTO days can be carried forward into the next calendar year?",
        "expected_answer": "Employees may carry forward up to 5 unused PTO days into the next calendar year, which must be utilized before March 31st.",
        "category": "leave_policy"
    },
    {
        "question": "How many paid sick leave days are provided annually upon joining?",
        "expected_answer": "Employees receive 12 paid sick days annually upon joining, covering personal illness, medical appointments, and dependent care.",
        "category": "leave_policy"
    },
    {
        "question": "What is the duration and pay for maternity leave?",
        "expected_answer": "Maternity leave provides 16 weeks of leave at 100% pay as a consecutive block.",
        "category": "leave_policy"
    },
    {
        "question": "What are the core office working hours and flexible bands?",
        "expected_answer": "Standard employment is 40 hours per week. Core office hours are Monday through Friday, 9:00 AM to 5:00 PM, with flexible start bands between 8:00 AM and 10:00 AM.",
        "category": "leave_policy"
    },

    # --- Answerable Cases: Company Travel & Expense Guidelines ---
    {
        "question": "What is the maximum daily meal allowance for business travel?",
        "expected_answer": "The maximum daily meal allowance is $75.00 per day total ($15.00 for breakfast, $25.00 for lunch, and $35.00 for dinner).",
        "category": "travel_expense"
    },
    {
        "question": "What are the nightly hotel rate caps for standard cities and high-cost metros?",
        "expected_answer": "Nightly hotel caps before tax are up to $180 per night for standard cities and up to $260 per night for high-cost metros (such as NYC, SF, London, Tokyo, Singapore).",
        "category": "travel_expense"
    },
    {
        "question": "What is the personal vehicle mileage reimbursement rate for business driving?",
        "expected_answer": "Personal vehicle mileage is reimbursed at $0.67 per mile driven.",
        "category": "travel_expense"
    },
    {
        "question": "Within how many days must travel expense reports be submitted?",
        "expected_answer": "Expense reports must be submitted through the finance portal within thirty (30) calendar days of trip completion.",
        "category": "travel_expense"
    },

    # --- Answerable Cases: Remote Work & Equipment Guide ---
    {
        "question": "How much is the one-time home office setup stipend for remote workers?",
        "expected_answer": "All regular full-time remote employees are entitled to a one-time home office setup stipend of $500.00 USD for ergonomic equipment.",
        "category": "remote_work"
    },
    {
        "question": "How much is the monthly internet and connectivity reimbursement?",
        "expected_answer": "Acme provides an automated recurring monthly connectivity stipend of $50.00 directly on regular payroll.",
        "category": "remote_work"
    },
    {
        "question": "What are the core collaboration hours for remote team members?",
        "expected_answer": "Remote personnel are expected to be available for synchronous communication and meetings between 10:00 AM and 3:00 PM in their designated primary time zone.",
        "category": "remote_work"
    },
    {
        "question": "How frequently are primary workstation laptops refreshed?",
        "expected_answer": "Primary workstations (Apple MacBook Pro or Lenovo ThinkPad) are refreshed every 3 years as company property.",
        "category": "remote_work"
    },

    # --- Deliberately Unanswerable Cases: Grounding & Hallucination Defense ---
    {
        "question": "What is the company policy regarding bringing dogs and pets to the office?",
        "expected_answer": "I don't have enough information in the provided documents to answer this.",
        "category": "hallucination_test"
    },
    {
        "question": "How many stock options or equity shares are granted to an Executive Vice President upon promotion?",
        "expected_answer": "I don't have enough information in the provided documents to answer this.",
        "category": "hallucination_test"
    },
    {
        "question": "What model and color of company car is provided to the CEO?",
        "expected_answer": "I don't have enough information in the provided documents to answer this.",
        "category": "hallucination_test"
    },
    {
        "question": "What is the dental and orthodontics insurance coverage limit in Japan?",
        "expected_answer": "I don't have enough information in the provided documents to answer this.",
        "category": "hallucination_test"
    }
]

async def seed_dataset():
    await connect_to_mongo()
    db = get_database()
    
    print("Seeding updated eval_cases matching 3 common user PDFs into MongoDB...")
    # Clear previous seed
    await db["eval_cases"].delete_many({})
    
    # Resolve document IDs by filename
    doc_map = {}
    docs_cursor = db["documents"].find({})
    async for d in docs_cursor:
        doc_map[d["filename"]] = str(d["_id"])

    print(f"Available documents in MongoDB: {list(doc_map.keys())}")

    # Document filename mappings for each category
    category_doc = {
        "leave_policy": "Employee_Handbook_and_Leave_Policy.pdf",
        "travel_expense": "Company_Travel_and_Expense_Guidelines.pdf",
        "remote_work": "Remote_Work_and_Equipment_Guide.pdf"
    }

    docs = []
    now = datetime.now(timezone.utc)
    for case in EVAL_CASES:
        cat = case["category"]
        expected_filename = category_doc.get(cat)
        expected_doc_id = doc_map.get(expected_filename) if expected_filename else None

        docs.append({
            "question": case["question"],
            "expected_answer": case["expected_answer"],
            "category": case["category"],
            "expected_document_id": expected_doc_id,
            "created_at": now
        })
    
    res = await db["eval_cases"].insert_many(docs)
    print(f"Successfully seeded {len(res.inserted_ids)} evaluation test cases into 'eval_cases' collection.")
    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_dataset())
