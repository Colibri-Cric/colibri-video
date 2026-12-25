"""One video from start to finish."""
import json, shutil, subprocess, sys, tempfile, traceback
from pathlib import Path
import soundfile as sf
from video import fetch, send

def draw(job, inp, timing, voices, tell):
    (job / "job.json").write_text(json.dumps({"inp": inp, "timing": timing, "voices": voices}), encoding="utf8"); end = None; tail = []
    with subprocess.Popen([sys.executable, "-u", str(Path(__file__).with_name("render.py")), str(job)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf8", errors="replace") as p:
        for line in p.stdout:
            if not line.startswith("@"): print(line, end="", flush=True); tail = (tail + [line.strip()])[-40:] if line.strip() else tail; continue
            step, n = json.loads(line[1:])
            if step == "end": end = n
            else: tell(step, n)
    if p.returncode or end is None: raise RuntimeError(tail[-1] if tail else f"the drawing stopped ({p.returncode})")
    return end
def run(inp, tell, speak):
    job = Path(tempfile.mkdtemp(prefix="video-")); timing = {}
    try:
        tell("voice", 0)
        for i, p in enumerate(inp["parts"]):
            f = job / f"v{i}.flac"
            if p.get("cached"):  # this sentence has not changed: its recording is reused, at no cost
                c = p["cached"]; fetch(c["url"], f); timing[p["id"]] = {"key": p["key"], "path": c["path"], "dur": c["dur"], "words": c["words"]}
            else:
                y, w = speak(p["say"], inp["voice"], inp["lang"]); sf.write(f, y, 24000); send(p["put"], f, "audio/flac"); timing[p["id"]] = {"key": p["key"], "path": p["path"], "dur": round(len(y) / 24000, 3), "words": w}
            tell("voice", 0)
        tell("timing", 0); return {"duration": round(draw(job, inp, timing, len(inp["parts"]), tell), 2), "timing": timing}
    except Exception as e:  # the sentences already recorded go back to the app, so the next try does not pay for them again
        traceback.print_exc(); return {"failed": f"{type(e).__name__}: {e}"[:400], "timing": timing}
    finally: shutil.rmtree(job, ignore_errors=True)
