"""Tulis spesifikasi OpenAPI ke ds/api/openapi.json (tanpa database).

Jalankan dari ds/api: python scripts/export_openapi.py
Tim web bisa generate client dari file ini (mis. openapi-typescript).
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.main import create_app  # noqa: E402

spec = create_app().openapi()
target = ROOT / "openapi.json"
target.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"OpenAPI ditulis ke {target.relative_to(ROOT.parent.parent)} ({len(spec['paths'])} path)")
