# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["faster-whisper==1.1.1"]
# ///
# Тайминги слов озвучки: uv run transcribe.py engine/audio/voice.mp3
# Результат: engine/audio/words.json  ->  [{"w": "слово", "s": начало, "e": конец}, ...]
# Нужен ffmpeg в PATH. Работает на CPU; с видеокартой NVIDIA поменяй device на "cuda".
import json, pathlib, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

src = pathlib.Path(sys.argv[1])
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                     capture_output=True, check=True).stdout
audio = np.frombuffer(raw, dtype=np.float32)
model = WhisperModel("medium", device="cpu", compute_type="int8")
segs, _ = model.transcribe(audio, language="ru", word_timestamps=True, beam_size=5)
words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for s in segs for w in s.words]
out = src.with_name("words.json")
out.write_text(json.dumps(words, ensure_ascii=False, indent=0), encoding="utf-8")
print(out, len(words), "слов:", " ".join(w["w"] for w in words)[:300])
