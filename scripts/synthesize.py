"""Synthesize Russian PCM WAV with the system's eSpeak NG library; no network."""
import ctypes
import ctypes.util
import io
import sys
import wave

text = sys.stdin.buffer.read(20001).decode('utf-8')
if not text.strip() or len(text) > 4000:
    raise ValueError('Invalid speech text')
lib = ctypes.CDLL(ctypes.util.find_library('espeak-ng') or 'libespeak-ng.so.1')
lib.espeak_Initialize.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_char_p, ctypes.c_int]
lib.espeak_Initialize.restype = ctypes.c_int
rate = lib.espeak_Initialize(2, 0, None, 0)
if rate <= 0:
    raise RuntimeError('Speech engine unavailable')
chunks = []
callback_type = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
@callback_type
def callback(samples, count, events):
    if samples and count:
        chunks.append(ctypes.string_at(samples, count * 2))
    return 0
lib.espeak_SetSynthCallback.argtypes = [callback_type]
lib.espeak_SetSynthCallback(callback)
lib.espeak_SetVoiceByName.argtypes = [ctypes.c_char_p]
if lib.espeak_SetVoiceByName(b'ru') != 0:
    raise RuntimeError('Russian voice unavailable')
lib.espeak_SetParameter(1, 145, 0)
lib.espeak_Synth.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint, ctypes.c_int, ctypes.c_uint, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p]
encoded = text.encode('utf-8')
if lib.espeak_Synth(encoded, len(encoded) + 1, 0, 0, 0, 1 | 0x1000, None, None) != 0:
    raise RuntimeError('Speech synthesis failed')
lib.espeak_Synchronize()
lib.espeak_Terminate()
output = io.BytesIO()
with wave.open(output, 'wb') as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(rate)
    wav.writeframes(b''.join(chunks))
sys.stdout.buffer.write(output.getvalue())
