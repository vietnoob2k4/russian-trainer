"""Synthesize Russian PCM WAV: prefers neural Edge TTS + ffmpeg, falls back to eSpeak NG."""
import asyncio
import ctypes
import ctypes.util
import io
import shutil
import subprocess
import sys
import wave

VOICE = "ru-RU-SvetlanaNeural"
RATE = "-5%"


def synthesize_neural(text: str) -> bytes | None:
    if not shutil.which("ffmpeg"):
        return None
    try:
        import edge_tts
    except ImportError:
        return None

    async def collect() -> bytes:
        comm = edge_tts.Communicate(text, VOICE, rate=RATE)
        parts = []
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                parts.append(chunk["data"])
        return b"".join(parts)

    try:
        mp3 = asyncio.run(asyncio.wait_for(collect(), timeout=8.0))
        if not mp3:
            return None
        proc = subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-f",
                "mp3",
                "-i",
                "pipe:0",
                "-f",
                "wav",
                "-ar",
                "22050",
                "-ac",
                "1",
                "pipe:1",
            ],
            input=mp3,
            capture_output=True,
            timeout=8,
        )
        if proc.returncode == 0 and proc.stdout.startswith(b"RIFF"):
            return proc.stdout
    except Exception:
        return None
    return None


def synthesize_espeak(text: str) -> bytes:
    lib = ctypes.CDLL(ctypes.util.find_library("espeak-ng") or "libespeak-ng.so.1")
    lib.espeak_Initialize.argtypes = [
        ctypes.c_int,
        ctypes.c_int,
        ctypes.c_char_p,
        ctypes.c_int,
    ]
    lib.espeak_Initialize.restype = ctypes.c_int
    rate = lib.espeak_Initialize(2, 0, None, 0)
    if rate <= 0:
        raise RuntimeError("Speech engine unavailable")
    chunks = []
    callback_type = ctypes.CFUNCTYPE(
        ctypes.c_int,
        ctypes.POINTER(ctypes.c_short),
        ctypes.c_int,
        ctypes.c_void_p,
    )

    @callback_type
    def callback(samples, count, events):
        if samples and count:
            chunks.append(ctypes.string_at(samples, count * 2))
        return 0

    lib.espeak_SetSynthCallback.argtypes = [callback_type]
    lib.espeak_SetSynthCallback(callback)
    lib.espeak_SetVoiceByName.argtypes = [ctypes.c_char_p]
    if lib.espeak_SetVoiceByName(b"ru") != 0:
        raise RuntimeError("Russian voice unavailable")
    lib.espeak_SetParameter(1, 145, 0)
    lib.espeak_Synth.argtypes = [
        ctypes.c_void_p,
        ctypes.c_size_t,
        ctypes.c_uint,
        ctypes.c_int,
        ctypes.c_uint,
        ctypes.c_uint,
        ctypes.c_void_p,
        ctypes.c_void_p,
    ]
    encoded = text.encode("utf-8")
    if (
        lib.espeak_Synth(
            encoded, len(encoded) + 1, 0, 0, 0, 1 | 0x1000, None, None
        )
        != 0
    ):
        raise RuntimeError("Speech synthesis failed")
    lib.espeak_Synchronize()
    lib.espeak_Terminate()
    output = io.BytesIO()
    with wave.open(output, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(b"".join(chunks))
    return output.getvalue()


def main() -> None:
    text = sys.stdin.buffer.read(20001).decode("utf-8")
    if not text.strip() or len(text) > 4000:
        raise ValueError("Invalid speech text")
    wav = synthesize_neural(text)
    if wav is None:
        wav = synthesize_espeak(text)
    sys.stdout.buffer.write(wav)


if __name__ == "__main__":
    main()
