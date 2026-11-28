FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy standalone backend directory into /app/backend
COPY . /app/backend/

ENV PYTHONPATH=/app
EXPOSE 8001

# Supports dynamic PORT injection from hosting platforms (e.g. Render, Railway, Cloud Run)
CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8001}"]
