"""
Sahayak AI - Server Launcher
Runs FastAPI backend with Uvicorn and auto-reloading to track all changes.
"""

import os
import sys
import uvicorn

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_BACKEND = os.path.join(CURRENT_DIR, "backend")

if PROJECT_BACKEND not in sys.path:
    sys.path.insert(0, PROJECT_BACKEND)

if __name__ == "__main__":
    print("=" * 60)
    print("   SAHAYAK AI - ACCESSIBILITY ASSISTANT SERVER")
    print("=" * 60)
    print(f"Backend directory:  {PROJECT_BACKEND}")
    print("Server URL:         http://127.0.0.1:8000")
    print("Auto-reload:        ENABLED (Tracking changes)")
    print("=" * 60)

    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        app_dir=PROJECT_BACKEND,
        reload_dirs=[PROJECT_BACKEND, os.path.join(CURRENT_DIR, "frontend")]
    )
