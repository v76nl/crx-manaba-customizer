"""読み上げ (voice/<声の名前>/lineNN.wav) を Whisper で書き起こし、言葉ごとの時刻を voice/<声の名前>/words.json に書く。

build_narrated.py が、字幕を文節ごとに出す時刻を決めるのに使う。
使い方: python words.py 声の名前
前提: faster-whisper と soundfile が入っていること (korakuen では ~/tts/qwen/.venv の python で動く)
"""
import argparse
import json
from pathlib import Path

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
        # 原稿を手がかりに渡し、字幕と同じ書き方 (漢字や英字) で書き起こさせる
        segments, _ = whisper.transcribe(str(folder / f"line{i:02d}.wav"), language="ja",
                                         word_timestamps=True, initial_prompt=line["text"])
        words = [[w.word, round(w.start, 3), round(w.end, 3)] for s in segments for w in s.words]
        result.append(words)
        print(f"line{i:02d}: {''.join(w[0] for w in words)}", flush=True)
    (folder / "words.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
