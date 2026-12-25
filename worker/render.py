"""Draws the pictures and joins the video, in a process of its own: Runpod's program runs an event loop, and Playwright refuses to work beside one."""
import json, sys
from pathlib import Path
import soundfile as sf
from video import make

if __name__ == "__main__":
    job = Path(sys.argv[1]); d = json.loads((job / "job.json").read_text(encoding="utf8")); (job / "job.json").unlink()  # it holds temporary links
    say = lambda *x: print("@" + json.dumps(x), flush=True)
    say("end", make(job, d["inp"], d["timing"], [sf.read(job / f"v{i}.flac") for i in range(d["voices"])], say))
