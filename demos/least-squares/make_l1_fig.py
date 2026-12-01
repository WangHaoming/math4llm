"""生成 l1-landscape.svg —— README 3.2 节「L1 有棱角」的四格配图。

纯标准库,无依赖。用法(在项目根目录或本目录均可):
    python3 demos/least-squares/make_l1_fig.py

数据 = sketch.js 的 INIT_PTS,配色 = sketch.js 的 COL;
改了 sketch.js 的初始散点后,同步改下面的 P 再重跑一次。
"""
import os

P = [[-6, -2], [-4.5, -1.5], [-3, 0], [-1.5, -0.5], [0, 1.5], [2, 1.5], [3.5, 3.5], [5, 3]]
n = len(P)
mx = sum(p[0] for p in P) / n
my = sum(p[1] for p in P) / n
K2 = sum((x - mx) * (y - my) for x, y in P) / sum((x - mx) ** 2 for x, y in P)
B2 = my - K2 * mx

def sse(k, b): return sum((y - k * x - b) ** 2 for x, y in P)
def sae(k, b): return sum(abs(y - k * x - b) for x, y in P)

best = None
for i in range(n):
    for j in range(i + 1, n):
        k = (P[j][1] - P[i][1]) / (P[j][0] - P[i][0])
        b = P[i][1] - k * P[i][0]
        if best is None or sae(k, b) < best[0]:
            best = (sae(k, b), k, b, i, j)
_, K1, B1, I1, J1 = best

BG = '#0f1117'; PANEL = '#161a23'; GRID = '#262b36'; AXIS = '#5c6370'
TXT = '#e6e6e6'; DIM = '#9aa0aa'
GREEN = '#51cf66'; PURPLE = '#b197fc'; RED = '#ff6b6b'; YELLOW = '#ffd43b'
FONT = "PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, sans-serif"

W, H = 980, 760
out = []
def add(s): out.append(s)

def text(x, y, s, size=13, col=TXT, anchor='start', weight='normal'):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{col}" '
        f'text-anchor="{anchor}" font-weight="{weight}">{s}</text>')

def label(x, y, s, size=12, col=TXT, anchor='start', weight='normal'):
    w = sum(size if ord(ch) > 127 else 0.6 * size for ch in s) + 8
    lx = x - 4 if anchor == 'start' else (x - w / 2 if anchor == 'middle' else x - w + 4)
    add(f'<rect x="{lx:.1f}" y="{y - size:.1f}" width="{w:.1f}" height="{size + 6}" rx="3" fill="{BG}" opacity="0.85"/>')
    text(x, y, s, size, col, anchor, weight)

class Panel:
    """一个小坐标系:数学坐标 -> SVG 像素(y 轴朝上)"""
    def __init__(self, x0, y0, w, h, xr, yr):
        self.x0, self.y0, self.w, self.h, self.xr, self.yr = x0, y0, w, h, xr, yr
    def X(self, x): return self.x0 + (x - self.xr[0]) / (self.xr[1] - self.xr[0]) * self.w
    def Y(self, y): return self.y0 + self.h - (y - self.yr[0]) / (self.yr[1] - self.yr[0]) * self.h
    def path(self, pts):
        return 'M' + ' L'.join(f'{self.X(x):.1f},{self.Y(y):.1f}' for x, y in pts)
    def frame(self):
        add(f'<rect x="{self.x0}" y="{self.y0}" width="{self.w}" height="{self.h}" fill="{PANEL}" stroke="{GRID}"/>')
    def clip(self, cid):
        add(f'<clipPath id="{cid}"><rect x="{self.x0}" y="{self.y0}" width="{self.w}" height="{self.h}"/></clipPath>')

def linspace(a, b, m): return [a + (b - a) * t / (m - 1) for t in range(m)]

add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="{FONT}">')
add(f'<rect width="{W}" height="{H}" rx="10" fill="{BG}"/>')

# ---------------- ① 单点罚分 ----------------
A = Panel(50, 70, 400, 260, (-2.5, 2.5), (-0.4, 4.2))
text(40, 36, '① 单个点的罚分:平方是光滑的碗,绝对值在 0 处有尖角', 15, TXT, weight='bold')
A.frame(); A.clip('ca')
add(f'<line x1="{A.X(-2.5)}" y1="{A.Y(0)}" x2="{A.X(2.5)}" y2="{A.Y(0)}" stroke="{AXIS}"/>')
add(f'<line x1="{A.X(0)}" y1="{A.Y(-0.4)}" x2="{A.X(0)}" y2="{A.Y(4.2)}" stroke="{AXIS}"/>')
add('<g clip-path="url(#ca)">')
# 尖角处"坡度说不清":一束都贴得住尖角的灰色直线
for s in (-0.75, -0.4, 0, 0.4, 0.75):
    add(f'<path d="{A.path([(-2.5, -2.5 * s), (2.5, 2.5 * s)])}" stroke="{DIM}" stroke-width="1" stroke-dasharray="4 4" fill="none" opacity="0.7"/>')
add(f'<path d="{A.path([(e, e * e) for e in linspace(-2.5, 2.5, 101)])}" stroke="{GREEN}" stroke-width="3" fill="none"/>')
add(f'<path d="{A.path([(-2.5, 2.5), (0, 0), (2.5, 2.5)])}" stroke="{PURPLE}" stroke-width="3" fill="none" stroke-linejoin="miter"/>')
# L2 在 e=1.6 处的切线(坡度 2e=3.2)
e0 = 1.6
add(f'<path d="{A.path([(e0 - 0.45, e0*e0 - 0.45*2*e0), (e0 + 0.45, e0*e0 + 0.45*2*e0)])}" stroke="{YELLOW}" stroke-width="2" fill="none"/>')
add(f'<circle cx="{A.X(e0):.1f}" cy="{A.Y(e0*e0):.1f}" r="4" fill="{YELLOW}"/>')
add('</g>')
add(f'<circle cx="{A.X(0):.1f}" cy="{A.Y(0):.1f}" r="5" fill="none" stroke="{TXT}" stroke-width="1.5"/>')
label(A.X(0), A.Y(3.75), 'e²(L2,绿)', 14, GREEN, 'middle', 'bold')
label(A.X(0), A.Y(3.25), '|e|(L1,紫)', 14, PURPLE, 'middle', 'bold')
label(A.X(e0) - 12, A.Y(2.75), '坡度 = 2e,越远越陡', 12, YELLOW, 'end')
label(A.X(-1.75), A.Y(1.0), '坡度恒为 −1', 12, PURPLE, 'middle')
label(A.X(1.75), A.Y(1.0), '坡度恒为 +1', 12, PURPLE, 'middle')
text(A.X(0), A.Y(-0.4) + 20, '尖角:灰色虚线都贴得住它,坡度说不清 —— 没有导数', 12, TXT, 'middle')
text(A.X(2.5), A.Y(0) - 6, 'e', 12, DIM, 'end')

# ---------------- ② 只拧 b 旋钮 ----------------
bs = linspace(B1 - 1.6, B1 + 1.6, 321)
sae_b = [sae(K1, b) for b in bs]; sse_b = [sse(K1, b) for b in bs]
def norm(v):
    lo, hi = min(v), max(v); return [(t - lo) / (hi - lo) for t in v]
nb_sae, nb_sse = norm(sae_b), norm(sse_b)
Bp = Panel(530, 70, 400, 260, (bs[0], bs[-1]), (-0.08, 1.32))
text(520, 36, '② k 固定、只拧 b 旋钮:SAE 是一段段折线', 15, TXT, weight='bold')
Bp.frame()
# 折点:直线恰好穿过某个数据点的位置 b = yᵢ − k·xᵢ
kinks = sorted(y - K1 * x for x, y in P)
for c in kinks:
    add(f'<line x1="{Bp.X(c):.1f}" y1="{Bp.y0}" x2="{Bp.X(c):.1f}" y2="{Bp.y0 + Bp.h}" stroke="{RED}" stroke-width="1" stroke-dasharray="2 4" opacity="0.55"/>')
add(f'<path d="{Bp.path(list(zip(bs, nb_sse)))}" stroke="{GREEN}" stroke-width="3" fill="none"/>')
add(f'<path d="{Bp.path(list(zip(bs, nb_sae)))}" stroke="{PURPLE}" stroke-width="3" fill="none" stroke-linejoin="miter"/>')
lo_sae, hi_sae = min(sae_b), max(sae_b)
for c in kinks:
    v = (sae(K1, c) - lo_sae) / (hi_sae - lo_sae)
    add(f'<circle cx="{Bp.X(c):.1f}" cy="{Bp.Y(v):.1f}" r="3.5" fill="{PURPLE}"/>')
add(f'<circle cx="{Bp.X(B1):.1f}" cy="{Bp.Y(0):.1f}" r="7" fill="none" stroke="{PURPLE}" stroke-width="2"/>')
label(Bp.X(B1), Bp.Y(0) + 22, '最低点卡在折点上', 12, PURPLE, 'middle')
cx = Bp.x0 + Bp.w / 2
label(cx, Bp.y0 + 24, 'SSE(b):一条光滑抛物线', 13, GREEN, 'middle', 'bold')
label(cx, Bp.y0 + 44, 'SAE(b):一段段直线拼成的折线', 13, PURPLE, 'middle', 'bold')
label(cx, Bp.y0 + 64, '红色竖虚线:蓝线恰好穿过某个红点 → 折点', 11, RED, 'middle')
text(Bp.x0, Bp.y0 + Bp.h + 20, '(两条曲线各自缩放到同一高度)', 11, DIM)
text(Bp.X(bs[-1]), Bp.y0 + Bp.h + 20, 'b →', 12, DIM, 'end')

# ---------------- ③④ 俯视参数平面 (k, b) ----------------
KR, BR = (0.22, 0.74), (-0.05, 1.75)
N = 160
ks = linspace(KR[0], KR[1], N); bgrid = linspace(BR[0], BR[1], N)

def contours(f, panel, levels, col):
    """简易 marching squares:每个等高线水平输出一条 path"""
    V = [[f(k, b) for k in ks] for b in bgrid]
    for li, lv in enumerate(levels):
        segs = []
        for r in range(N - 1):
            for c in range(N - 1):
                corners = [(ks[c], bgrid[r], V[r][c]), (ks[c+1], bgrid[r], V[r][c+1]),
                           (ks[c+1], bgrid[r+1], V[r+1][c+1]), (ks[c], bgrid[r+1], V[r+1][c])]
                pts = []
                for a in range(4):
                    (x1, y1, v1), (x2, y2, v2) = corners[a], corners[(a + 1) % 4]
                    if (v1 - lv) * (v2 - lv) < 0:
                        t = (lv - v1) / (v2 - v1)
                        pts.append((x1 + t * (x2 - x1), y1 + t * (y2 - y1)))
                if len(pts) >= 2:
                    segs.append(pts[:2])
                if len(pts) == 4:
                    segs.append(pts[2:])
        d = ' '.join(f'M{panel.X(a[0]):.1f},{panel.Y(a[1]):.1f} L{panel.X(b[0]):.1f},{panel.Y(b[1]):.1f}' for a, b in segs)
        op = 0.95 - 0.6 * li / len(levels)
        add(f'<path d="{d}" stroke="{col}" stroke-width="1.4" fill="none" opacity="{op:.2f}"/>')

def levels_for(f, kmin, bmin):
    lo = f(kmin, bmin)
    hi = max(f(KR[a], BR[c]) for a in (0, 1) for c in (0, 1))
    return [lo + (hi - lo) * (t / 10) ** 2 for t in range(1, 10)]

def axes_labels(p):
    text(p.x0 + p.w, p.y0 + p.h + 20, '斜率 k →', 12, DIM, 'end')
    text(p.x0 - 8, p.y0 + 14, 'b', 12, DIM, 'end')
    text(p.x0 - 8, p.y0 + 28, '↑', 12, DIM, 'end')

C = Panel(50, 440, 400, 260, KR, BR)
text(40, 406, '③ 俯视 SSE 地形(参数平面 k-b):一圈圈光滑的椭圆', 15, TXT, weight='bold')
C.frame(); C.clip('cc'); add('<g clip-path="url(#cc)">')
contours(sse, C, levels_for(sse, K2, B2), GREEN)
add('</g>')
add(f'<circle cx="{C.X(K2):.1f}" cy="{C.Y(B2):.1f}" r="6" fill="{GREEN}"/>')
label(C.X(K2) + 12, C.Y(B2) - 10, '碗底 = 绿线', 12, GREEN)
label(C.x0 + 10, C.y0 + C.h - 12, '处处光滑:哪里都能算出明确的下坡方向', 12, TXT)
axes_labels(C)

D = Panel(530, 440, 400, 260, KR, BR)
text(520, 406, '④ 俯视 SAE 地形:多边形等高线,带着一道道棱', 15, TXT, weight='bold')
D.frame(); D.clip('cd'); add('<g clip-path="url(#cd)">')
# 棱:直线恰好穿过第 i 个点  <=>  b = yᵢ − xᵢ·k,在参数平面里也是一条直线
for i, (x, y) in enumerate(P):
    on = i in (I1, J1)
    add(f'<path d="{D.path([(KR[0], y - x * KR[0]), (KR[1], y - x * KR[1])])}" stroke="{RED}" '
        f'stroke-width="{2 if on else 1}" stroke-dasharray="{"none" if on else "3 4"}" fill="none" opacity="{0.95 if on else 0.5}"/>')
contours(sae, D, levels_for(sae, K1, B1), PURPLE)
add('</g>')
add(f'<circle cx="{D.X(K1):.1f}" cy="{D.Y(B1):.1f}" r="6" fill="{PURPLE}"/>')
label(D.X(K1) + 14, D.Y(B1) - 30, '最低点 = 两条实线棱的交点', 12, PURPLE)
label(D.X(K1) + 14, D.Y(B1) - 12, '= 紫线同时穿过这两个红点', 12, PURPLE)
label(D.x0 + 10, D.y0 + D.h - 12, '红线 = 棱(蓝线恰好穿过某个红点):跨过它坡度突变', 12, RED)
axes_labels(D)

text(W / 2, H - 16, f'数据 = demo 初始的 8 个红点;紫线 k={K1:.3f}, b={B1:.3f};绿线 k={K2:.3f}, b={B2:.3f}', 12, DIM, 'middle')
add('</svg>')

dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'l1-landscape.svg')
with open(dst, 'w') as fh:
    fh.write('\n'.join(out))
print(f'已写入 {dst}  紫线 k={K1:.3f} b={B1:.3f}  绿线 k={K2:.3f} b={B2:.3f}')
