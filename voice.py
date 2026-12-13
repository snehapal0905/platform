"""
Maya's voice: free neural text-to-speech (Microsoft Edge online voices, via the edge-tts package).
No account or key needed. If it can't be reached, the browser's built-in voice is used instead.
"""
import asyncio
import hashlib
import queue
import threading
from collections import OrderedDict

try:
    import edge_tts
except ImportError:  # pip install edge-tts
    edge_tts = None

VOICE = "en-IN-NeerjaNeural"   # Indian English, female
RATE = "+10%"                  # a little quicker than the default pace

_cache, _lock = OrderedDict(), threading.Lock()


async def _synth(text):
    audio = bytearray()
    async for chunk in edge_tts.Communicate(text, VOICE, rate=RATE).stream():
        if chunk["type"] == "audio":
            audio += chunk["data"]
    return bytes(audio)


def speech(text):
    """MP3 bytes for text, or None if the voice service is unavailable."""
    if edge_tts is None or not text:
        return None
    key = hashlib.sha1(text.encode()).hexdigest()
    with _lock:
        if key in _cache:
            return _cache[key]
    try:
        audio = asyncio.run(asyncio.wait_for(_synth(text), timeout=12))
    except Exception as exc:  # noqa: BLE001 - fall back to the browser voice
        print(f"  Voice unavailable: {type(exc).__name__}: {exc}")
        return None
    with _lock:
        _cache[key] = audio
        while len(_cache) > 200:
            _cache.popitem(last=False)
    return audio



def stream(text):
    """Yield MP3 chunks as they are produced, so playback can start almost at once."""
    key = hashlib.sha1(text.encode()).hexdigest()
    with _lock:
        cached = _cache.get(key)
    if cached:
        yield cached
        return
    q = queue.Queue()

    def run():
        async def go():
            async for chunk in edge_tts.Communicate(text, VOICE, rate=RATE).stream():
                if chunk["type"] == "audio":
                    q.put(chunk["data"])
        try:
            asyncio.run(asyncio.wait_for(go(), timeout=15))
        except Exception as exc:  # noqa: BLE001
            print(f"  Voice unavailable: {type(exc).__name__}: {exc}")
        q.put(None)

    threading.Thread(target=run, daemon=True).start()
    parts = []
    while (part := q.get()) is not None:
        parts.append(part)
        yield part
    if parts:
        with _lock:
            _cache[key] = b"".join(parts)


def available():
    return edge_tts is not None
