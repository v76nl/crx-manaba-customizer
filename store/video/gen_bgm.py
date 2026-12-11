"""ACE-Step 1.5 でデモ動画の BGM (歌なし) を作る。

ACE-Step 1.5 のリポジトリの中で実行する: cd ACE-Step-1.5 && uv run python gen_bgm.py 出力先フォルダ [--duration 秒] [--count 本数]
読み上げの下で流すため、主張しすぎない落ち着いた曲にする。テンポや調などを指定するので、曲の設計に言語モデル (thinking) は使わない。
"""
import argparse
import os
import sys

sys.path.insert(0, os.getcwd())

from acestep.handler import AceStepHandler  # noqa: E402
from acestep.inference import GenerationConfig, GenerationParams, generate_music  # noqa: E402
from acestep.llm_inference import LLMHandler  # noqa: E402

CAPTION = (
    "light and friendly campus life background music, soft acoustic guitar, warm electric piano, "
    "gentle marimba accents, airy pads, relaxed soft beat with light shaker, positive, fresh, calm, "
    "instrumental, no vocals, unobtrusive, suitable under narration"
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("out_dir")
    parser.add_argument("--duration", type=float, default=140)
    parser.add_argument("--count", type=int, default=2)
    args = parser.parse_args()

    dit = AceStepHandler()
    status, ok = dit.initialize_service(project_root=os.getcwd(), config_path="acestep-v15-turbo", device="auto", offload_to_cpu=False)
    if not ok:
        sys.exit(f"DiT の読み込みに失敗しました: {status}")

    params = GenerationParams(
        task_type="text2music",
        caption=CAPTION,
        lyrics="[Instrumental]",
        instrumental=True,
        bpm=100,
        keyscale="C major",
        timesignature="4",
        duration=args.duration,
        thinking=False,
        inference_steps=8,
    )
    config = GenerationConfig(batch_size=args.count, audio_format="wav")
    result = generate_music(dit, LLMHandler(), params, config, save_dir=args.out_dir)
    if not result.success:
        sys.exit(f"生成に失敗しました: {result.error}")
    for audio in result.audios:
        print(f"{audio['path']} (seed {audio['params']['seed']})")


if __name__ == "__main__":
    main()
