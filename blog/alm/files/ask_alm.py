# 소리 하나를 Qwen2-Audio에게 들려주고 질문하기 (원본 · 무음 · 잡음 대조군)
# 필요: GPU 약 16GB 이상(bf16), pip install transformers librosa accelerate
# transformers 5.x 기준 (프로세서 인자 이름 audio=)
# 실행: python ask_alm.py 소리.wav
import sys
import numpy as np
import librosa
import torch
from transformers import AutoProcessor, Qwen2AudioForConditionalGeneration

MID = "Qwen/Qwen2-Audio-7B-Instruct"
processor = AutoProcessor.from_pretrained(MID)
model = Qwen2AudioForConditionalGeneration.from_pretrained(
    MID, dtype=torch.bfloat16, device_map="auto")
SR = processor.feature_extractor.sampling_rate  # 16000

def ask(wave: np.ndarray, question: str, max_new_tokens: int = 128) -> str:
    conv = [{"role": "user", "content": [
        {"type": "audio", "audio_url": "clip.wav"},  # 자리표시: 실제 파형은 아래 audio=로 넘긴다
        {"type": "text", "text": question},
    ]}]
    text = processor.apply_chat_template(conv, add_generation_prompt=True, tokenize=False)
    inputs = processor(text=text, audio=[wave], return_tensors="pt", padding=True).to(model.device)
    out = model.generate(**inputs, max_new_tokens=max_new_tokens, do_sample=False)
    out = out[:, inputs["input_ids"].shape[1]:]          # 질문 부분 잘라 내기
    return processor.batch_decode(out, skip_special_tokens=True)[0]

clip, _ = librosa.load(sys.argv[1], sr=SR)               # 예: 10초짜리 소리
silence = np.zeros_like(clip)
noise = (0.01 * np.random.default_rng(0).standard_normal(len(clip))).astype(np.float32)

questions = [
    "Describe all sound events in this clip, in temporal order.",
    "Is there a dog barking in this clip? Answer yes or no.",
    "Is there glass breaking in this clip? Answer yes or no.",   # 없는 소리: 환각 점검
]
for q in questions:
    print("Q:", q)
    print("  원본:", ask(clip, q))
    print("  무음:", ask(silence, q))   # 대조군: 답이 그대로면 듣지 않고 답하는 것
    print("  잡음:", ask(noise, q))
