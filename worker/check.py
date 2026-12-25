"""Makes a short video through Runpod's own program, with a tone for a voice. Run during the build: a missing piece stops it there, not during a paid video."""
import asyncio, http.server, subprocess, tempfile, threading, time
from pathlib import Path
from types import SimpleNamespace
import sys, dev, video, numpy as np
sys.modules["voice"] = SimpleNamespace(learn=lambda *a: None, speak=dev.tone)  # the real voice is checked on its own
import handler, runpod
from runpod.serverless.modules.rp_job import run_job

def scene(id, kind, text, items=(), **k):
    e = {"text": text, "headline": "", "accent": "", "sub": "", "note": "", "value": 0, "unit": "", "countries": [], "photos": [], "sources": [], "images": []}
    return {**e, "id": id, "kind": kind, "items": [{"label": "", "detail": "", "value": 0, "unit": "", "icon": "", "lat": 0, "lon": 0, "cue": "", **x} for x in items], **k}
SCRIPT = {"sensitive": False, "pronunciation": [], "caption": "", "hashtags": [], "scenes": [
    scene("s1", "hook", "Voici un essai très court, déjà animé.", headline="Un essai très court", accent="essai", images=[{"id": "a", "path": "img/a.jpg", "credit": "Essai", "fx": .5, "fy": .4}]),
    scene("s2", "map", "La carte montre deux pays voisins.", headline="Deux pays", countries=["Cameroon", "Chad"], items=[{"label": "Yaoundé", "lat": 3.87, "lon": 11.52, "cue": "La carte"}]),
    scene("cta", "cta", "Merci et suivez-nous.", items=[{"cue": "suivez-nous"}])]}
COMP = {"script": SCRIPT, "lang": "fr", "voice": "essai", "sources": [], "brand": {"name": "Colibri & Co", "color": "#1f6feb", "logo": ""}, "authors": "", "speed": 90}
GOT = {}
class Store(http.server.BaseHTTPRequestHandler):
    def do_GET(self): b = GOT[self.path]; self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_PUT(self): GOT[self.path] = self.rfile.read(int(self.headers["Content-Length"])); self.send_response(200); self.send_header("Content-Length", "0"); self.end_headers()
    def log_message(self, *a): pass
def parts(tmp):
    from playwright.sync_api import sync_playwright
    srv, base = video.serve(tmp)
    with sync_playwright() as p: b, g = video.page_of(p, base); g.add_script_tag(url=base + "compile.js"); r = g.evaluate("c => Compile.parts(c.script, c.lang, c.voice)", COMP); b.close()
    srv.shutdown(); return r

if __name__ == "__main__":
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Store); threading.Thread(target=s.serve_forever, daemon=True).start(); at = f"http://127.0.0.1:{s.server_port}"
    with tempfile.TemporaryDirectory() as t:
        t = Path(t); subprocess.run([video.FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=900x1200", "-frames:v", "1", str(t / "a.jpg")], check=True); GOT["/a.jpg"] = (t / "a.jpg").read_bytes()
        P = [{"id": p["id"], "key": p["key"], "say": p["say"], "path": f"audio/{p['id']}.flac", "put": f"{at}/{p['id']}.flac"} for p in parts(t)]
        inp = {"lang": "fr", "voice": "essai", "ref": {}, "parts": P, "compile": COMP, "files": {"img/a.jpg": f"{at}/a.jpg"}, "out": f"{at}/out.mp4"}; steps = []; t0 = time.time()
        def tell(_, x): steps.append(x["step"]); print(round(time.time() - t0), x, flush=True)
        runpod.serverless.progress_update = tell
        def go(): r = asyncio.run(run_job(handler.handler, {"id": "check", "input": inp})); assert "output" in r, r; return r["output"]
        n = 24000; tone = np.sin(2 * np.pi * 220 * np.arange(n * 2) / n) * .3  # two seconds at 220 Hz
        for k in (.9, 1.1):
            y, _ = video.stretch(t, [(tone, n)], k)[0]; hz = np.abs(np.fft.rfft(y)).argmax() * n / len(y); assert abs(len(y) / n - 2 / k) < .06 and abs(hz - 220) < 4, (k, len(y) / n, hz)
        r = go(); assert r.get("duration", 0) > 3, r.get("failed"); assert len(r["timing"]) == 3
        (t / "o.mp4").write_bytes(GOT["/out.mp4"]); err = subprocess.run([video.FFMPEG, "-v", "error", "-i", str(t / "o.mp4"), "-f", "null", "-"], capture_output=True, text=True).stderr
        assert len(GOT["/out.mp4"]) > 50_000 and not err, err; assert "upload" in steps
        P[0]["put"] = f"http://127.0.0.1:9/no"; inp["parts"] = [P[1], P[0]]; real = video.time.sleep; video.time.sleep = lambda n: None
        r = go(); video.time.sleep = real; assert "failed" in r and list(r["timing"]) == ["s2"], r
    print(f"the short video is complete: {len(GOT['/out.mp4']) / 1e6:.1f} MB", flush=True)
