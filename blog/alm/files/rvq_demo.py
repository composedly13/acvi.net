import torch
torch.manual_seed(0)

def kmeans(x, K, iters=20):
    c = x[torch.randperm(len(x))[:K]].clone()          # 무작위 점 K개로 시작
    for _ in range(iters):
        ids = torch.cdist(x, c).argmin(1)              # 가장 가까운 대표 찾기
        for k in range(K):
            if (ids == k).any(): c[k] = x[ids == k].mean(0)   # 대표를 구역의 평균으로
    return c

def vq(x, codebook):
    ids = torch.cdist(x, codebook).argmin(1)
    return ids, codebook[ids]

# "인코더 출력"을 흉내 낸 8차원 벡터 4,000개
x = torch.randn(4000, 8) @ torch.randn(8, 8) * 0.5

residual, recon = x.clone(), torch.zeros_like(x)
print(f"양자화 전          오차 {x.pow(2).mean():.3f}")
for stage in range(4):
    cb = kmeans(residual, K=16)                       # 이 단계의 코드북 (16개 = 4비트)
    ids, q = vq(residual, cb)
    recon += q                                        # 누적 복원
    residual = x - recon                              # 남은 오차를 다음 단계로
    print(f"코드북 {stage+1}개 ({4*(stage+1):2d}비트) 오차 {residual.pow(2).mean():.3f}")

cb = kmeans(x, K=256)                                 # 비교: 한 번에 256개 (8비트)
print(f"코드북 1개 256개 (8비트) 오차 {(x - vq(x, cb)[1]).pow(2).mean():.3f}")
