# Full server with all conversion engines. Build from repo root:
#   docker build -f backend/Dockerfile -t global-pdf-tools .
FROM node:22-bookworm-slim AS web
WORKDIR /src/frontend
COPY frontend/package*.json ./
COPY frontend/scripts ./scripts
RUN npm ci
COPY frontend/ ./
RUN npm run ocr:langs && npx vite build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer libreoffice-calc libreoffice-impress fonts-noto-core fonts-noto-extra \
      qpdf ghostscript python3 python3-pip python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/helpers/requirements.txt helpers/
RUN python3 -m venv /opt/py && /opt/py/bin/pip install --no-cache-dir -r helpers/requirements.txt
ENV PYTHON_BIN=/opt/py/bin/python NODE_ENV=production FRONTEND_DIST=/app/frontend/dist TMP_DIR=/tmp/gpt-jobs
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
COPY --from=web /src/frontend/dist /app/frontend/dist
RUN useradd -r -m gpt && mkdir -p /tmp/gpt-jobs uploads && chown -R gpt /tmp/gpt-jobs uploads
USER gpt
EXPOSE 8080
CMD ["node", "src/server.js"]
