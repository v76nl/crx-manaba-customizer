"""読み上げと BGM を付けたデモ動画 (out/demo_<声の名前>_<BGMの名前>.mp4) を作る。

1. 読み上げ (voice/<声の名前>/lineNN.wav) の長さを測り、読み終わるまで場面が続くよう、場面ごとに再生を遅くする対応表を作る
2. render.mjs に対応表を渡して映像を撮る
3. 読み上げを場面に合わせて並べ、BGM (<BGMの名前>.wav) を読み上げの間だけ下げて混ぜ、映像と合わせる
4. narration.json の text を、読み上げに合わせた字幕として映像に焼き込む
途中のファイル (対応表 timemap_<声の名前>.json と、音なしの映像 video_<声の名前>.mp4) は out/work/ に置く

使い方: python build_narrated.py 声の名前 [--bgm bgm1] [--skip-video]
前提: voice/<声の名前>/ に tts_qwen.py か tts_irodori.py の出力、<BGMの名前>.wav に BGM を置く。ffmpeg と node が使えること
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
# index.html の場面の切り替わり (秒) と全体の長さ。index.html の .scene の --s / --e と合わせる
BOUNDARIES = [6.5, 19, 26, 40, 57, 71, 83, 93, 102]
END = 110.0
# 場面の終わりの何秒前から、元の速さで再生するか
WIPE = 0.7
# 読み終わってから次の場面に移るまでの間
PAUSE_AFTER = 0.6
# 最後の場面は、読み終わってからこの秒数だけ画面を残す
TAIL = 2.0
# 読み上げをそろえる大きさ (LUFS)
VOICE_LUFS = -16.0
# BGM の音量 (倍率)。読み上げより十分小さくし、読み上げの間はさらに下げる
BGM_GAIN = 0.2
# 字幕のフォント
SUB_FONT = "Yu Gothic"


def wav_seconds(path: Path) -> float:
    result = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                            capture_output=True, text=True, check=True)
    return float(result.stdout)


def loudness(path: Path) -> float:
    """音声全体の大きさ (LUFS) を測る。"""
    result = subprocess.run(["ffmpeg", "-v", "info", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
                            capture_output=True, text=True)
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", result.stderr)[-1])


def build_timemap(lines, durations):
    """場面ごとに、読み上げの長さに合わせる対応表を作る。

    読み上げが場面より長ければ、収まる倍率で再生を遅くする。短ければ、読み終わったところで残りを飛ばして次の場面に移る。
    飛ばす部分に動きがあると見えなくなるため、index.html の動きは読み上げの間に終わらせておく。
    """
    starts = [0.0, *BOUNDARIES]
    ends = [*BOUNDARIES, END]
    segments, voice_at, n = [], [], 0.0
    for i, line in enumerate(lines):
        s, e = starts[i], ends[i]
        last = i == len(lines) - 1
        body_end = e if last else e - WIPE
        offset = line["start"] - s
        need = offset + durations[i] + (TAIL if last else PAUSE_AFTER)
        k = max(1.0, need / (body_end - s))
        if need < body_end - s:
            body_end = s + need
            e = body_end if last else body_end + WIPE
        segments.append({"n0": n, "n1": n + (body_end - s) * k, "o0": s, "o1": body_end})
        voice_at.append(n + offset * k)
        n += (body_end - s) * k
        if not last:
            segments.append({"n0": n, "n1": n + WIPE, "o0": body_end, "o1": e})
            n += WIPE
    return {"total": round(n, 3), "segments": segments}, voice_at


def ass_time(t: float) -> str:
    cs = round(t * 100)
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def write_subtitles(path: Path, lines, voice_at, durations):
    """読み上げの間だけ出す字幕 (ASS) を書く。1行を文ごとに分け、文字数の割合で時間を配る。"""
    events = []
    for line, at, d in zip(lines, voice_at, durations):
        sentences = [x for x in re.split(r"(?<=。)", line["text"]) if x.strip()]
        total = sum(len(x) for x in sentences)
        t = at
        for x in sentences:
            dt = d * len(x) / total
            events.append(f"Dialogue: 0,{ass_time(t)},{ass_time(t + dt)},Sub,,0,0,0,,{x.rstrip('。')}")
            t += dt
    path.write_text("\n".join([
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 0", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, "
        "StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        # 白い背景に濃い色の文字。枠や影は付けない
        f"Style: Sub,{SUB_FONT},40,&H002A170F,&H002A170F,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,1,0,0,2,240,240,62,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        *events, "",
    ]), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("voice", help="声の名前 (voice/ の下のフォルダ名)")
    parser.add_argument("--bgm", default="bgm1", help="BGM の名前 (<名前>.wav を使う。デフォルト: bgm1)")
    parser.add_argument("--skip-video", action="store_true", help="映像は撮り直さず、音だけ作り直す")
    args = parser.parse_args()

    lines = json.loads((HERE / "narration.json").read_text(encoding="utf-8"))["lines"]
    voices = [HERE / "voice" / args.voice / f"line{i:02d}.wav" for i in range(len(lines))]
    durations = [wav_seconds(v) for v in voices]
    timemap, voice_at = build_timemap(lines, durations)
    out = HERE / "out"
    work = out / "work"
    work.mkdir(parents=True, exist_ok=True)
    timemap_path = work / f"timemap_{args.voice}.json"
    timemap_path.write_text(json.dumps(timemap, indent=1), encoding="utf-8")
    print(f"全体 {timemap['total']:.1f} 秒")
    for line, at, d in zip(lines, voice_at, durations):
        print(f"  {at:6.1f} 秒から {d:4.1f} 秒  {line['scene']}")

    video = work / f"video_{args.voice}.mp4"
    if not args.skip_video:
        subprocess.run(["node", str(HERE / "render.mjs"), str(video), "--timemap", str(timemap_path)], check=True)

    # 読み上げを並べた音声 (voice) と BGM を作り、読み上げを合図に BGM を下げる (サイドチェイン)
    total = timemap["total"]
    inputs, filters = [], []
    for i, (v, at) in enumerate(zip(voices, voice_at)):
        inputs += ["-i", str(v)]
        ms = int(at * 1000)
        # 行ごとに音量がばらつくため、測った大きさから倍率を決めてそろえる。
        # 自動で音量を追い続ける処理 (loudnorm の動的モード) は抑揚を崩すため使わない
        gain = VOICE_LUFS - loudness(v)
        filters.append(f"[{i}:a]volume={gain:.2f}dB,aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[v{i}]")
    n = len(voices)
    inputs += ["-stream_loop", "-1", "-i", str(HERE / f"{args.bgm}.wav")]
    filters.append("".join(f"[v{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0,apad=whole_dur={total},atrim=0:{total},asplit=2[voice][key]")
    filters.append(
        f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{total},volume={BGM_GAIN},"
        f"afade=t=in:d=1.5,afade=t=out:st={total - 3}:d=3[bgm]"
    )
    filters.append("[bgm][key]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=600[ducked]")
    filters.append("[voice][ducked]amix=inputs=2:normalize=0,alimiter=limit=0.9[mix]")
    # 字幕は out/work/ からの相対パスで渡す (Windows のドライブ名の : をフィルタの区切りと誤読させないため)
    write_subtitles(work / f"subs_{args.voice}.ass", lines, voice_at, durations)
    filters.append(f"[{n + 1}:v]subtitles=subs_{args.voice}.ass[vout]")
    result = out / f"demo_{args.voice}_{args.bgm}.mp4"
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", *inputs, "-i", str(video.resolve()),
        "-filter_complex", ";".join(filters),
        "-map", "[vout]", "-map", "[mix]", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
        str(result.resolve()),
    ], check=True, cwd=work)
    print(f"書き出しました: {result}")


if __name__ == "__main__":
    main()
