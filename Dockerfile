# plek API server.
#   docker build -t plek . && docker run -p 8000:8000 --env-file .env plek
#
# The Overture open data (a few GB) is NOT baked into the image. Put it on a
# volume mounted at /data and run scripts/download_overture.py --out /data
# once per monthly Overture release.
FROM python:3.13-slim

WORKDIR /app
COPY pyproject.toml README.md ./
COPY src ./src
COPY scripts ./scripts
RUN pip install --no-cache-dir .

ENV PLEK_OVERTURE_DIR=/data \
    PORT=8000
EXPOSE 8000

# One worker: background jobs run on threads inside this process (see jobs.py).
CMD ["sh", "-c", "uvicorn plek.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers"]
