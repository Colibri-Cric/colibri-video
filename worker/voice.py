"""Voice cloning with Qwen3-TTS, then the exact time of every spoken word with Whisper."""
import os, re, tempfile, unicodedata
from difflib import SequenceMatcher
from pathlib import Path
import librosa, numpy as np, torch
from video import fetch

REFS = Path(tempfile.gettempdir()) / "voices"; MODEL = os.environ.get("VOICE_MODEL", "Qwen/Qwen3-TTS-12Hz-1.7B-Base"); LANG = {"fr": "French", "en": "English"}
_tts = _asr = None; _prompt = {}
def load():
    global _tts, _asr
    if _tts is None:
        from qwen_tts import Qwen3TTSModel
        from faster_whisper import WhisperModel
        from huggingface_hub import snapshot_download
        from transformers import AutoProcessor
        folder = snapshot_download(MODEL, local_files_only=True)  # by its folder: with its online name, transformers calls the internet at every start
        _tts = Qwen3TTSModel.from_pretrained(folder, device_map="cuda:0" if torch.cuda.is_available() else "cpu", dtype=torch.bfloat16)
        _tts.processor = AutoProcessor.from_pretrained(folder)  # opened from a folder, qwen_tts would cut names such as YouTube differently
        _asr = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=6)
def learn(voice, ref):
    """The reference recordings are private: they come from the storage with a temporary link and are never part of the image."""
    if not re.fullmatch(r"[a-z]{2,20}", voice): raise ValueError("unknown voice")
    REFS.mkdir(exist_ok=True)
    for ext in ("txt", "wav"):
        if not (REFS / f"{voice}.{ext}").exists(): fetch(ref[ext], REFS / f"{voice}.{ext}")
def prompt(voice):
    if voice not in _prompt:
        if not re.fullmatch(r"[a-z]{2,20}", voice) or not (REFS / f"{voice}.wav").exists(): raise ValueError("unknown voice")
        y, sr = librosa.load(REFS / f"{voice}.wav", sr=24000); y, _ = librosa.effects.trim(y, top_db=35); _prompt[voice] = _tts.create_voice_clone_prompt(ref_audio=(y, sr), ref_text=(REFS / f"{voice}.txt").read_text(encoding="utf8").strip())
    return _prompt[voice]
flat = lambda s: re.sub(r"[\W_]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
def words(y, lang):
    s, _ = _asr.transcribe(librosa.resample(y, orig_sr=24000, target_sr=16000), language=lang, word_timestamps=True, beam_size=3)
    return [[w.word.strip(), round(float(w.start), 3), round(float(w.end), 3)] for g in s for w in g.words]
def speak(text, voice, lang):
    """Listens to the result; a take that skips or invents words is recorded again, and the best one is kept."""
    load(); p = prompt(voice); best = None
    for seed in (7, 11, 23, 42):
        torch.manual_seed(seed); torch.cuda.manual_seed_all(seed)
        w, sr = _tts.generate_voice_clone(text=text, language=LANG[lang], voice_clone_prompt=p, max_new_tokens=min(1500, 120 + len(text) * 2)); y = np.asarray(w[0], dtype=np.float32); y = librosa.resample(y, orig_sr=sr, target_sr=24000) if sr != 24000 else y
        y, _ = librosa.effects.trim(y, top_db=38); W = words(y, lang); a, b = flat(text), flat("".join(x[0] for x in W)); pace = len(a) / max(.1, len(y) / 24000)
        score = SequenceMatcher(None, a, b, autojunk=False).ratio() - (.2 if not 8 < pace < 22 else 0) - (.2 if not W else 0)
        if best is None or score > best[0]: best = (score, y, W)
        if score > .82: break
    print(f"voice {len(y) / 24000:.1f}s, match {best[0]:.2f}, seed {seed}", flush=True)
    if best[0] < .4: raise RuntimeError("the voice could not be recorded clearly")
    return best[1], best[2]
