# Build from the root of the repository: docker build -f worker/Dockerfile .
FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 HF_HOME=/models PLAYWRIGHT_BROWSERS_PATH=/browsers PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg sox libsndfile1 libatomic1 && rm -rf /var/lib/apt/lists/*
RUN pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu126
COPY worker/requirements.txt /app/
RUN pip install -r /app/requirements.txt
# Playwright's own Node.js needs libatomic1, installed above
RUN playwright install --with-deps chromium
# stop here, not during a paid video, if a program or a library is missing
RUN ffmpeg -version > /dev/null && python -c "import runpod, qwen_tts, faster_whisper, librosa, scipy.signal; from playwright.sync_api import sync_playwright as P; p = P().start(); b = p.chromium.launch(); print('browser', b.version); b.close(); p.stop()"
# the models are part of the image, so starting a video downloads nothing
RUN python -c "from huggingface_hub import snapshot_download as d; d('Qwen/Qwen3-TTS-12Hz-1.7B-Base')"
RUN python -c "from faster_whisper import WhisperModel as W; W('small', device='cpu', compute_type='int8')"
ENV HF_HUB_OFFLINE=1
COPY public/engine /app/engine
COPY worker/*.py worker/compile.js /app/
WORKDIR /app
# load both models once without internet, exactly as a real video does (on the processor here)
RUN python -c "import voice; voice.load()"
# make a whole short video, with a tone instead of a voice
RUN python check.py
CMD ["python", "handler.py"]
