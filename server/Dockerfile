FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn --extra-index-url https://download.pytorch.org/whl/cpu
COPY . .
RUN useradd --create-home app && mkdir /data && chown app /data
USER app
EXPOSE 5000
# one worker on purpose: training and the planner keep their state in memory
CMD ["sh", "-c", "python seed.py --if-empty && exec gunicorn --bind 0.0.0.0:5000 --workers 1 --threads 8 --timeout 120 app:app"]
