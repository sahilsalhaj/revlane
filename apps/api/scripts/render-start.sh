# #!/usr/bin/env bash
# set -euo pipefail

# python -m alembic -c alembic.ini upgrade head
# python -m app.seed
# exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
#!/usr/bin/env bash
set -e

alembic upgrade head
python -m app.seed
python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"