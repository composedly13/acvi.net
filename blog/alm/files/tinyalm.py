import torch, torch.nn as nn, torch.nn.functional as F
torch.manual_seed(0)
exec(open("minigpt_def.py").read())   # 06편의 Block, MiniGPT 정의

# 0) "사전학습된 LLM": 06편의 미니 GPT를 텍스트로만 학습
lines = ["질문: 무슨 소리? 답: 개가 짖는다.\n", "질문: 무슨 소리? 답: 고양이가 운다.\n", "질문: 무슨 소리? 답: 비가 온다.\n"]
text = "".join(lines[i] for i in torch.randint(0, 3, (150,)))   # 순서를 섞어 문맥만으로는 답을 모르게
chars = sorted(set(text)); stoi = {c: i for i, c in enumerate(chars)}
enc = lambda s: torch.tensor([stoi[c] for c in s])
data = enc(text)
llm = MiniGPT(vocab=len(chars))
opt = torch.optim.AdamW(llm.parameters(), lr=3e-3)
for step in range(400):
    i = torch.randint(0, len(data) - 65, (16,))
    x = torch.stack([data[j:j+64] for j in i]); y = torch.stack([data[j+1:j+65] for j in i])
    _, loss = llm(x, targets=y); opt.zero_grad(); loss.backward(); opt.step()
print("LLM 사전학습 손실", round(loss.item(), 3))

# 1) 가짜 "오디오 인코더" 출력: 클래스마다 다른 패턴 + 잡음, 프레임 20개 x 32차원
D_ENC, T = 32, 20
protos = torch.randn(3, D_ENC)
answers = ["개가 짖는다.", "고양이가 운다.", "비가 온다."]
def fake_audio(c):
    return protos[c] + 0.5 * torch.randn(T, D_ENC)

class TinyALM(nn.Module):
    def __init__(self, llm, enc_dim=D_ENC, k=2):
        super().__init__()
        self.llm, self.k = llm, k
        d = llm.tok.embedding_dim
        self.adapter = nn.Sequential(nn.Linear(enc_dim * k, d), nn.GELU(), nn.Linear(d, d))
    def embed(self, feats, prompt_ids):
        B, T, D = feats.shape
        a = self.adapter(feats.reshape(B, T // self.k, D * self.k))   # (B, 10, d)
        return torch.cat([a, self.llm.tok(prompt_ids)], dim=1), a.shape[1]
    def forward(self, feats, prompt_ids, answer_ids):
        x, n_a = self.embed(feats, torch.cat([prompt_ids, answer_ids.clamp(min=0)], 1))
        B = feats.shape[0]
        labels = torch.cat([torch.full((B, n_a + prompt_ids.shape[1]), -100), answer_ids], 1)
        _, loss = self.llm(embeds=x[:, :-1], targets=labels[:, 1:])
        return loss

model = TinyALM(llm)
for p in llm.parameters(): p.requires_grad = False          # LLM 고정, 어댑터만 학습
opt = torch.optim.AdamW(model.adapter.parameters(), lr=1e-3)
prompt = enc("질문: 무슨 소리? 답: ")
for step in range(500):
    cs = torch.randint(0, 3, (16,))
    feats = torch.stack([fake_audio(c) for c in cs])
    ans = [enc(answers[c] + "\n") for c in cs]
    L = max(len(a) for a in ans)
    ans = torch.stack([F.pad(a, (0, L - len(a)), value=-100) for a in ans])  # 패딩은 손실에서 제외
    loss = model(feats, prompt.repeat(16, 1), ans)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 100 == 0: print("어댑터 학습", step, round(loss.item(), 3))

@torch.no_grad()
def ask(c):
    x, _ = model.embed(fake_audio(c)[None], prompt[None])
    out = ""
    for _ in range(12):
        logits, _ = llm(embeds=x)
        nxt = logits[0, -1].argmax()
        if chars[nxt] == "\n": break
        out += chars[nxt]
        x = torch.cat([x, llm.tok(nxt.view(1, 1))], 1)
    return out
for c in range(3): print(answers[c], "->", ask(c))
