"""読み上げ (voice/<声の名前>/lineNN.wav) を Whisper で書き起こし、言葉ごとの時刻を voice/<声の名前>/words.json に書く。

build_narrated.py が、字幕を文節ごとに出す時刻を決めるのに使う。
使い方: python words.py 声の名前
前提: faster-whisper と soundfile と librosa が入っていること (korakuen では ~/tts/qwen/.venv の python で動く)
"""
import argparse
import json
from pathlib import Path

import librosa
import soundfile as sf
from faster_whisper import WhisperModel

HERE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("voice", help="声の名前 (voice/ の下のフォルダ名)")
    args = parser.parse_args()

    lines = json.loads((HERE / "narration.json").read_text(encoding="utf-8"))["lines"]
    folder = HERE / "voice" / args.voice
    # CTranslate2 は CUDA 12 のライブラリを要し、TTS 側の torch と合わないことがあるため CPU で動かす
    whisper = WhisperModel("large-v3", device="cpu", compute_type="int8")
    result = []
    for i, line in enumerate(lines):
        # ファイル名を渡すと、入っている PyAV の版によって読めないことがあるため、16kHz の波形にして渡す
        wav, sr = sf.read(folder / f"line{i:02d}.wav", dtype="float32")
        if wav.ndim > 1:
            wav = wav.mean(axis=1)
        audio = librosa.resample(wav, orig_sr=sr, target_sr=16000)
        # 原稿を手がかりに渡し、字幕と同じ書き方 (漢字や英字) で書き起こさせる。
        # 手がかりを渡すと、原稿の前半を読み終えたものとして飛ばすことがあるため、短すぎたら手がかりなしで書き起こし直す
        for prompt in [line["text"], None]:
            segments, _ = whisper.transcribe(audio, language="ja", word_timestamps=True, initial_prompt=prompt)
            words = [[w.word, round(w.start, 3), round(w.end, 3)] for s in segments for w in s.words]
            if len("".join(w[0] for w in words)) >= 0.8 * len(line["text"]):
                break
        result.append(words)
        print(f"line{i:02d}: {''.join(w[0] for w in words)}", flush=True)
    (folder / "words.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
