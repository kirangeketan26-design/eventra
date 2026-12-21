FROM node:24-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.14-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=web /web/dist /app/frontend
ENV SPA_ROOT=/app/frontend MEDIA_ROOT=/data/uploads DEBUG=False
RUN groupadd --system eventra && useradd --system --gid eventra eventra && mkdir -p /data/uploads /app/staticfiles && chown -R eventra:eventra /data /app
USER eventra
EXPOSE 8000
CMD ["python", "-m", "config.serve"]
