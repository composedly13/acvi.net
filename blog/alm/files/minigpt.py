import torch, torch.nn as nn, torch.nn.functional as F

class Block(nn.Module):
    def __init__(self, d, n_head):
        super().__init__()
        self.n_head = n_head
        self.norm1, self.norm2 = nn.LayerNorm(d), nn.LayerNorm(d)
        self.qkv = nn.Linear(d, 3 * d)       # q, k, v를 한 번에 만든다
        self.proj = nn.Linear(d, d)          # head들을 합친 뒤 섞기
        self.mlp = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))

    def attn(self, x):                       # x: (B, T, d)
        B, T, d = x.shape
        q, k, v = self.qkv(x).split(d, dim=-1)
        # (B, T, d) -> (B, head, T, d/head): head마다 따로 attention
        q, k, v = [t.view(B, T, self.n_head, -1).transpose(1, 2) for t in (q, k, v)]
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True)  # 3절의 한 줄 수식
        return self.proj(y.transpose(1, 2).reshape(B, T, d))

    def forward(self, x):
        x = x + self.attn(self.norm1(x))     # 정보 교환 + 잔차
        x = x + self.mlp(self.norm2(x))      # 개별 가공 + 잔차
        return x

class MiniGPT(nn.Module):
    def __init__(self, vocab, d=128, n_head=4, n_layer=4, max_len=256):
        super().__init__()
        self.tok = nn.Embedding(vocab, d)    # 2절의 룩업 테이블
        self.pos = nn.Embedding(max_len, d)  # 학습되는 위치 임베딩
        self.blocks = nn.ModuleList([Block(d, n_head) for _ in range(n_layer)])
        self.norm, self.head = nn.LayerNorm(d), nn.Linear(d, vocab)

    def forward(self, ids=None, embeds=None, targets=None):
        x = self.tok(ids) if embeds is None else embeds        # 11편 TinyALM에서 쓰는 입구
        x = x + self.pos(torch.arange(x.shape[1]))
        for blk in self.blocks:
            x = blk(x)
        logits = self.head(self.norm(x))                       # (B, T, vocab)
        loss = None if targets is None else F.cross_entropy(
            logits.reshape(-1, logits.shape[-1]), targets.reshape(-1), ignore_index=-100)
        return logits, loss

# 학습: 입력과 정답은 한 칸 밀린 관계 (2절 2-4)
text = "개가 짖는다. 고양이가 운다. 개가 운다. 고양이가 짖지 않는다. " * 50
chars = sorted(set(text)); stoi = {c: i for i, c in enumerate(chars)}
data = torch.tensor([stoi[c] for c in text])
model = MiniGPT(vocab=len(chars))
opt = torch.optim.AdamW(model.parameters(), lr=3e-3)
for step in range(300):
    i = torch.randint(0, len(data) - 65, (16,))
    x = torch.stack([data[j:j + 64] for j in i])
    y = torch.stack([data[j + 1:j + 65] for j in i])
    _, loss = model(x, targets=y)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 100 == 0: print(step, round(loss.item(), 3))

# 생성: 하나씩 뽑아 뒤에 붙이기 (자기회귀)
ids = torch.tensor([[stoi["개"]]])
for _ in range(20):
    logits, _ = model(ids)
    nxt = torch.multinomial(F.softmax(logits[0, -1], dim=-1), 1)
    ids = torch.cat([ids, nxt.view(1, 1)], dim=1)
print("".join(chars[i] for i in ids[0]))
