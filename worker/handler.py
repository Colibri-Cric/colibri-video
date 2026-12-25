import runpod
import job, voice
def handler(event):
    voice.learn(event["input"]["voice"], event["input"]["ref"])
    return job.run(event["input"], lambda step, n: runpod.serverless.progress_update(event, {"step": step, "progress": n}), voice.speak)
if __name__ == "__main__": runpod.serverless.start({"handler": handler})
