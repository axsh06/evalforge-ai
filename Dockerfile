FROM node:24-alpine AS ui
WORKDIR /web
ENV NEXT_TELEMETRY_DISABLED=1
COPY frontend/package*.json ./
RUN npm ci
COPY frontend .
RUN npm run build
FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app app
COPY migrations migrations
COPY alembic.ini .
COPY --from=ui /web/out site
USER 10001
CMD ["sh","-c","alembic upgrade head && exec uvicorn app.main:api --host 0.0.0.0"]
