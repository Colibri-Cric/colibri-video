"""Stands in for Runpod on this computer. Sentences without a recording get a neutral tone, not a voice: only for testing the app."""
import http.server, json, os, threading, time, uuid
import numpy as np
import job
J = {}
def tone(text, voice, lang):
    ws = text.split(); y, W, t = [], [], 0.
    for w in ws:
        d = .07 * max(2, len(w)); q = np.arange(int(d * 24000)) / 24000; y.append(np.sin(2 * np.pi * 170 * q) * np.hanning(len(q)) * .2); W.append([w, round(t, 3), round(t + d, 3)]); t += d
    return np.concatenate(y).astype("float32"), W
def work(i, inp):
    t = time.time()
    try: J[i]["status"] = "IN_PROGRESS"; o = job.run(inp, lambda s, n: J[i].update(output={"step": s, "progress": n}), tone); J[i].update(status="COMPLETED", output=o)
    except Exception as e: import traceback; traceback.print_exc(); J[i].update(status="FAILED", error=str(e))
    J[i]["executionTime"] = int((time.time() - t) * 1000); print(J[i]["status"], J[i]["executionTime"], flush=True)
class H(http.server.BaseHTTPRequestHandler):
    def out(self, o, c=200): b = json.dumps(o).encode(); self.send_response(c); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/run": i = uuid.uuid4().hex; J[i] = {"id": i, "status": "IN_QUEUE"}; threading.Thread(target=work, args=(i, d["input"]), daemon=True).start(); return self.out(J[i])
        i = self.path.split("/")[-1]; J.get(i, {}).update(status="CANCELLED"); self.out(J.get(i, {}))
    def do_GET(self): i = self.path.split("/")[-1]; self.out(J[i]) if i in J else self.out({}, 404)
    def log_message(self, *a): pass
if __name__ == "__main__": print("worker ready", flush=True); http.server.ThreadingHTTPServer(("127.0.0.1", 8200), H).serve_forever()
