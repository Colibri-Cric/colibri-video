"""Pictures, music and assembly. No voice model here, so this part also runs on an ordinary computer."""
import functools, http.server, json, multiprocessing, os, re, shutil, subprocess, threading, time, urllib.parse
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
import numpy as np, requests, soundfile as sf
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
ENGINE = next(p for p in (HERE / "engine", HERE.parent / "public" / "engine") if p.exists())
FFMPEG = os.environ.get("FFMPEG", "ffmpeg"); CHROME = os.environ.get("CHROME_CHANNEL") or None
FPS, SR = 30, 48000

def fetch(url, to):
    for i in range(4):
        try:
            with requests.get(url, stream=True, timeout=60) as r:
                r.raise_for_status()
                with open(to, "wb") as f:
                    for c in r.iter_content(1 << 20): f.write(c)
            return
        except requests.RequestException:
            if i == 3: raise RuntimeError("a file could not be fetched") from None  # the address is a secret: never log it
            time.sleep(2 * i + 1)
def send(url, path, kind):
    for i in range(4):
        try:
            with open(path, "rb") as f: r = requests.put(url, data=f, headers={"Content-Type": kind}, timeout=600)
            if r.ok: return
            code = r.status_code
        except requests.RequestException: code = 0
        time.sleep(2 * i + 1)
    raise RuntimeError(f"a file could not be saved ({code})")

class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".woff2": "font/woff2"}
    def __init__(self, *a, job, **k): self.job = job; super().__init__(*a, directory=str(ENGINE), **k)
    def translate_path(self, path):
        p = urllib.parse.unquote(path.split("?")[0]).lstrip("/")
        if p == "compile.js": return str(HERE / "compile.js")
        if re.fullmatch(r"job/\d+\.(jpg|png)", p): return str(self.job / p[4:])
        return super().translate_path(path)
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer): request_queue_size = 256; daemon_threads = True  # many browsers ask at the same time
def serve(job):
    s = Server(("127.0.0.1", 0), functools.partial(Files, job=job)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f"http://127.0.0.1:{s.server_port}/"

def page_of(p, base):
    b = p.chromium.launch(channel=CHROME, args=["--force-color-profile=srgb", "--disable-gpu"]); g = b.new_page(viewport={"width": 1080, "height": 1920}); g.goto(base + "index.html"); return b, g
def plan(base, comp, timing, urls):
    """Final instructions, built from the length of the real voice."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, g = page_of(p, base); g.add_script_tag(url=base + "compile.js")
        r = g.evaluate("""([c, t, u]) => { const r = Compile.buildDoc({ ...c, brand: { ...c.brand, logo: u[c.brand.logo] || '' }, timing: t, url: p => u[p] || '' }); return { doc: r.doc, starts: r.starts, real: r.real } }""", [comp, timing, urls]); b.close(); return r
def chunk(base, doc, a, z, out):
    """Frames a to z, in one process with its own browser."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, g = page_of(p, base); info = g.evaluate("d => init(d)", doc)
        if info["bad"]: raise RuntimeError(f"{len(info['bad'])} images could not be shown")
        f = subprocess.Popen([FFMPEG, "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-threads", "2", "-r", str(FPS), out], stdin=subprocess.PIPE)
        for n in range(a, z):
            g.evaluate("t => render(t)", n / FPS); f.stdin.write(g.screenshot(type="jpeg", quality=93))
        f.stdin.close(); code = f.wait(); b.close()
        if code: raise RuntimeError("video encoding failed")
    return z - a

def music(end, turn):
    """Soft pad and plucked notes, brighter from `turn`: the pilot's music, computed, so free of rights."""
    n = int((end + 1) * SR); T = np.arange(n) / SR; m = np.zeros(n); bar = 4.; hz = lambda k: 440 * 2 ** ((k - 69) / 12)
    A = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]; B = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]
    for b in range(int(end / bar) + 1):
        s = b * bar; ch = (B if s >= turn - 1 else A)[b % 4]; i0 = int(s * SR); L = min(int((bar + 1.5) * SR), n - i0); t = np.arange(L) / SR
        env = np.clip(t / 1.2, 0, 1) * np.clip((bar + 1.5 - t) / 1.5, 0, 1)
        for k in ch + [ch[0] - 12]:
            for d in (-.6, .6): m[i0:i0 + L] += env * (np.sin(2 * np.pi * (hz(k) + d * .4) * t) + .25 * np.sin(4 * np.pi * hz(k) * t)) * .05
        for j in range(8):
            i1 = i0 + int(j * .5 * SR); l = min(int(.9 * SR), n - i1)
            if l <= 0: continue
            q = np.arange(l) / SR; k = ch[[0, 2, 1, 2, 0, 1, 2, 1][j]] + 12
            m[i1:i1 + l] += np.sin(2 * np.pi * hz(k) * q + .8 * np.exp(-q * 9) * np.sin(4 * np.pi * hz(k) * q)) * np.exp(-q * 5) * np.clip(q / .004, 0, 1) * (.07 if j % 2 == 0 else .045)
    return m * np.clip(T / .8, 0, 1) * np.clip((end - T) / 2.2, 0, 1)
def mix(voices, starts, end, turn, out):
    v = np.zeros(int((end + 1) * SR))
    for (y, r), s in zip(voices, starts):
        y = np.asarray(y, float); y = y.mean(1) if y.ndim > 1 else y; y = resample_poly(y, SR, r) if r != SR else y
        loud = y[np.abs(y) > .02]; y = y / (np.sqrt((loud ** 2).mean()) if len(loud) else 1) * .11; y = np.where(np.abs(y) > .4, np.sign(y) * (.4 + .15 * np.tanh((np.abs(y) - .4) / .15)), y); i = int(s * SR)  # a click in one recording must not lower the whole video
        y = y[:len(v) - i]; v[i:i + len(y)] += y
    m = music(end, turn)[:len(v)]; e = np.convolve(np.abs(v[::480]), np.ones(40) / 40, "same"); duck = np.interp(np.arange(len(v)) / SR, np.arange(len(e)) * .01, 1 - .5 * np.clip(e / .05, 0, 1))
    x = (v + m * duck * .32)[:int(end * SR)]; sf.write(out, x * .7 / max(np.abs(x).max(), 1e-6), SR)

def stretch(job, voices, k):
    """Reads faster (k > 1) or slower, at the same pitch."""
    if abs(k - 1) < .001: return voices
    out = []
    for i, (y, r) in enumerate(voices):
        a, b = job / f"p{i}.wav", job / f"q{i}.wav"; sf.write(a, y, r); subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(a), "-af", f"atempo={k}", str(b)], check=True); out.append(sf.read(b))
    return out

def make(job, inp, timing, voices, tell):
    """job: work folder. timing: what the app needs back. voices: [(samples, rate)] in scene order."""
    urls = {}; (job / "img").mkdir(exist_ok=True)
    for i, (path, url) in enumerate(inp["files"].items()):
        ext = "png" if path.endswith(".png") else "jpg"; fetch(url, job / f"{i}.{ext}"); urls[path] = f"job/{i}.{ext}"
    srv, base = serve(job)
    try:
        r = plan(base, inp["compile"], timing, urls); doc, end = r["doc"], r["doc"]["end"]
        if not r["real"]: raise RuntimeError("the voice does not match the script")
        S = inp["compile"]["script"]["scenes"]; late = [r["starts"][i] for i, s in enumerate(S) if s["kind"] in ("steps", "contacts", "cta") and r["starts"][i] > end * .4]
        mix(stretch(job, voices, inp["compile"].get("speed", 100) / 100), r["starts"], end, late[0] if late else end * .65, job / "mix.wav")
        total = int(end * FPS); n = max(1, min(int(os.environ.get("RENDER_WORKERS") or os.environ.get("RUNPOD_CPU_COUNT") or 0) or (os.cpu_count() or 2), 12)); size = max(60, -(-total // (n * 3))); cuts = [(a, min(total, a + size)) for a in range(0, total, size)]; done = 0; tell("frames", 0)
        with ProcessPoolExecutor(n, mp_context=multiprocessing.get_context("spawn")) as ex:
            fs = [ex.submit(chunk, base, doc, a, z, str(job / f"c{i:03}.mp4")) for i, (a, z) in enumerate(cuts)]
            for f in as_completed(fs): done += f.result(); tell("frames", round(done / total * 97))
        (job / "list.txt").write_text("".join(f"file 'c{i:03}.mp4'\n" for i in range(len(cuts))))
        out = job / "out.mp4"
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(job / "list.txt"), "-i", str(job / "mix.wav"), "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(SR), "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", str(out)], check=True)
    finally: srv.shutdown()
    tell("upload", 98); send(inp["out"], out, "video/mp4"); return end
