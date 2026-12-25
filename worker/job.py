"""One video from start to finish."""
import io, shutil, tempfile
from pathlib import Path
import soundfile as sf
from video import fetch, make, send

def run(inp, tell, speak):
    job = Path(tempfile.mkdtemp(prefix="video-"))
    try:
        timing, voices = {}, []; tell("voice", 0)
        for i, p in enumerate(inp["parts"]):
            f = job / f"v{i}.flac"
            if p.get("cached"):  # this sentence has not changed: its recording is reused, at no cost
                c = p["cached"]; fetch(c["url"], f); y, r = sf.read(f); timing[p["id"]] = {"key": p["key"], "path": c["path"], "dur": c["dur"], "words": c["words"]}
            else:
                y, w = speak(p["say"], inp["voice"], inp["lang"]); r = 24000; sf.write(f, y, r); send(p["put"], f, "audio/flac"); timing[p["id"]] = {"key": p["key"], "path": p["path"], "dur": round(len(y) / r, 3), "words": w}
            voices.append((y, r)); tell("voice", 0)
        tell("timing", 0); end = make(job, inp, timing, voices, tell); return {"duration": round(end, 2), "timing": timing}
    finally: shutil.rmtree(job, ignore_errors=True)
