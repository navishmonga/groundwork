import sys
from pathlib import Path

# Bootstrap sys.path so running directly from 'backend' directory resolves 'backend' package
_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from backend.app.main import app
from backend.app.core.config import settings

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=settings.PORT, reload=True)
