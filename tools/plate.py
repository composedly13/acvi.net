#!/usr/bin/env python3
"""acvi 판 무늬 생성기 (클라드니 마디선). 외부 라이브러리 없음.

무늬 규칙
  슬러그의 알파벳 순번 합(a=1 … z=26, 숫자·하이픈 제외)의 끝 두 자리 → (n, m)
  f(x,y) = cos(nπx)·cos(mπy) + cos(mπx)·cos(nπy),  f = 0 인 선 = 무늬
  예: drrk = d4 + r18 + r18 + k11 = 51 → (5, 1)

로고 심벌
  acvi = a1 + c3 + v22 + i9 = 35 → (3, 5) 의 반대칭형
  f(x,y) = cos(3πx)·cos(5πy) − cos(5πx)·cos(3πy) 의 왼쪽 아래 1/4 판 [0, .5]²
  (이 1/4 판의 오른쪽·위 가장자리는 그 자체로 마디선이라 잘라도 판이 성립)

쓰는 법
  python3 tools/plate.py drrk            # 모드, 선 길이, 권장 굵기, path
  python3 tools/plate.py drrk --symbol   # index.html <svg class="defs"> 에 넣을 <symbol> 한 줄
  python3 tools/plate.py --logo          # 로고 심벌 path
"""
import math, sys

INK_TARGET = 6.4   # 선 길이(단위 판) × 굵기(100 단위) 목표값. 다섯 타일의 회색값 맞춤용
SW_MIN, SW_MAX = 0.5, 1.8


def mode(slug):
    s = sum(ord(c) - 96 for c in slug.lower() if 'a' <= c <= 'z') % 100
    n, m = divmod(s, 10)
    return (n, m) if (n or m) else (1, 1)


def field(n, m, sign=1):
    pi = math.pi
    return lambda x, y: (math.cos(n*pi*x)*math.cos(m*pi*y)
                         + sign*math.cos(m*pi*x)*math.cos(n*pi*y))


def contour(f, x0=0.0, x1=1.0, y0=0.0, y1=1.0, N=200):
    """마칭 스퀘어 → 이어진 선 목록 (단위 좌표)."""
    xs = [x0 + (x1-x0)*i/N for i in range(N+1)]
    ys = [y0 + (y1-y0)*j/N for j in range(N+1)]
    F = [[f(x, y) + 1e-9 for x in xs] for y in ys]
    segs = []
    for j in range(N):
        for i in range(N):
            P = [(xs[i], ys[j]), (xs[i+1], ys[j]), (xs[i+1], ys[j+1]), (xs[i], ys[j+1])]
            V = [F[j][i], F[j][i+1], F[j+1][i+1], F[j+1][i]]
            pts = []
            for k in range(4):
                a, b = k, (k+1) % 4
                if (V[a] > 0) != (V[b] > 0):
                    t = V[a]/(V[a]-V[b])
                    pts.append((P[a][0]+t*(P[b][0]-P[a][0]), P[a][1]+t*(P[b][1]-P[a][1])))
            if len(pts) == 2:
                segs.append((pts[0], pts[1]))
            elif len(pts) == 4:
                vc = f((xs[i]+xs[i+1])/2, (ys[j]+ys[j+1])/2)
                if (vc > 0) == (V[0] > 0):
                    segs += [(pts[0], pts[3]), (pts[1], pts[2])]
                else:
                    segs += [(pts[0], pts[1]), (pts[2], pts[3])]
    return _chain(segs)


def _chain(segs, q=1e-7):
    key = lambda p: (round(p[0]/q), round(p[1]/q))
    adj = {}
    for i, (a, b) in enumerate(segs):
        adj.setdefault(key(a), []).append(i)
        adj.setdefault(key(b), []).append(i)
    used = [False]*len(segs)
    lines = []
    for s in range(len(segs)):
        if used[s]:
            continue
        used[s] = True
        line = list(segs[s])
        for _ in (0, 1):
            while True:
                end = line[-1]
                nxt = next((i for i in adj.get(key(end), []) if not used[i]), None)
                if nxt is None:
                    break
                used[nxt] = True
                p, r = segs[nxt]
                line.append(r if key(p) == key(end) else p)
            line.reverse()
        lines.append(line)
    return lines


def _rdp(line, tol):
    if len(line) < 3:
        return line
    (ax, ay), (bx, by) = line[0], line[-1]
    L = math.hypot(bx-ax, by-ay)
    dmax, idx = 0.0, 0
    for i in range(1, len(line)-1):
        px, py = line[i]
        d = math.hypot(px-ax, py-ay) if L == 0 else abs((bx-ax)*(ay-py) - (by-ay)*(ax-px))/L
        if d > dmax:
            dmax, idx = d, i
    if dmax > tol:
        return _rdp(line[:idx+1], tol)[:-1] + _rdp(line[idx:], tol)
    return [line[0], line[-1]]


def length(lines):
    return sum(math.hypot(b[0]-a[0], b[1]-a[1]) for ln in lines for a, b in zip(ln, ln[1:]))


def _num(v):
    s = f"{v:.1f}".rstrip('0').rstrip('.')
    if s.startswith('0.'):
        s = s[1:]
    elif s.startswith('-0.'):
        s = '-' + s[2:]
    return '0' if s in ('', '-0') else s


def path(lines, size=100.0, tol=0.0015, scale=1.0):
    """단위 좌표 선 → SVG path (y 위쪽이 +, 0..size). 상대 좌표로 짧게."""
    out = []
    for ln in lines:
        pts = [(round(x*size*scale*10)/10, round((size - y*size*scale)*10)/10) for x, y in _rdp(ln, tol)]
        closed = len(pts) > 3 and pts[0] == pts[-1]
        d = 'M' + _num(pts[0][0]) + ' ' + _num(pts[0][1])
        rel, (px, py) = [], pts[0]
        for x, y in (pts[1:-1] if closed else pts[1:]):
            dx, dy = round((x-px)*10)/10, round((y-py)*10)/10
            if dx or dy:
                rel.append(_num(dx) + (' ' if not _num(dy).startswith('-') else '') + _num(dy))
                px, py = x, y
        if rel:
            d += 'l' + ' '.join(rel).replace(' -', '-')
        out.append(d + ('z' if closed else ''))
    return ''.join(out)


def tile(slug, N=200):
    n, m = mode(slug)
    lines = contour(field(n, m, 1), N=N)
    L = length(lines)
    sw = max(SW_MIN, min(SW_MAX, INK_TARGET / L))
    return dict(slug=slug, mode=(n, m), length=round(L, 2), stroke=round(sw, 2), lines=lines, d=path(lines))


def logo_lines(N=240):
    """(3,5) 반대칭형의 1/4 판. 가장자리와 겹치는 선(x=.5, y=.5)은 판의 테두리이므로 뺀다."""
    e = .5 - 1e-5   # 테두리 마디선 x=.5, y=.5 바로 안쪽까지만 계산
    lines = contour(field(3, 5, -1), 0, e, 0, e, N=N)
    return [[(x/e, y/e) for x, y in ln] for ln in lines if length([ln]) > .01]


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--logo' in sys.argv:
        print(path(logo_lines(), tol=.001))
        sys.exit()
    if not args:
        print(__doc__)
        sys.exit(1)
    t = tile(args[0])
    if '--symbol' in sys.argv:
        print(f'<symbol id="p-{t["slug"]}" viewBox="0 0 100 100"><path d="{t["d"]}" style="stroke-width:{t["stroke"]}"/></symbol>')
    else:
        print(f'{t["slug"]}: 모드 {t["mode"]}, 선 길이 {t["length"]}, 굵기 {t["stroke"]}')
        print(t['d'])
