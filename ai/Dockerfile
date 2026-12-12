FROM python:3.12-slim AS build

ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
RUN apt-get update && apt-get install -y --no-install-recommends binutils && rm -rf /var/lib/apt/lists/*
RUN python -m venv /venv
ENV PATH=/venv/bin:$PATH

COPY requirements.txt .
# Buang test bawaan paket, cache bytecode, dan simbol debug .so (scipy/numpy/sklearn) agar image ramping.
RUN pip install -r requirements.txt \
    && find /venv -depth -type d \( -name tests -o -name __pycache__ \) -exec rm -rf {} + \
    && find /venv -name '*.so*' -type f -exec strip --strip-unneeded {} + 2>/dev/null; true

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH=/venv/bin:$PATH
WORKDIR /app

COPY --from=build /venv /venv
COPY app ./app
COPY artifacts ./artifacts

RUN useradd --create-home app
USER app

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request,sys; urllib.request.urlopen('http://127.0.0.1:8000/docs')" || exit 1
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
