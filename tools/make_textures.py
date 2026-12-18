"""
텍스처 이미지 생성 스크립트 (실행하지 않아도 textures/ 폴더에 결과 PNG가 이미 있음)

- 얼굴 텍스처 3장 (1024 x 512, 2의 거듭제곱 -> WebGL1에서 mipmap 가능)
  눈,볼,입은 사용자가 제공한 원작 캐릭터 이미지(tools/ref)에서 잘라서 붙임 (출처는 보고서에 명시)
  구의 UV는 u = 경도/360도, v = 위도이므로 이미지는 "지구 지도"처럼 펼친 모양이다.
  u = 0.25 (x = 256px)가 +Z 방향 = 캐릭터 얼굴 정면이라서 얼굴을 x = 256 근처에 그린다.
  구 바깥에서 보면 u가 커질수록 왼쪽으로 가므로 이미지가 좌우 반전되어 보인다(얼굴은 대칭이라 무관).
- 모래 / 물결 / 통나무 벽 텍스처 (256 x 256, 이음새 없이 반복되도록 가장자리를 감싸서 그림)

실행: python3 tools/make_textures.py   (Pillow 필요, 얼굴 PNG도 다시 만들어지니 주의)
      python3 tools/make_textures.py logwall   <- 통나무 벽 텍스처만 만들기
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'textures')
SS = 2                      # 2배로 그린 뒤 줄여서 계단 현상 줄이기
W, H = 1024 * SS, 512 * SS
CX, CY = 256 * SS, 250 * SS  # 얼굴 중심 (u = 0.25, 적도보다 살짝 위)
FACE = 1.2                   # 얼굴 요소 전체 크기 배율

def s(v):
    return int(v * SS * FACE)


def new_face(bg=(255, 255, 255, 255)):
    img = Image.new('RGBA', (W, H), bg)
    return img, ImageDraw.Draw(img)


def save(img, name):
    img = img.resize((W // SS, H // SS), Image.LANCZOS)
    img.save(os.path.join(OUT, name))
    print('saved', name)


# ----------------------------------------------------------------------------
# 얼굴은 직접 그리지 않고, 사용자가 준 원작 이미지(tools/ref/*_ref.png)에서
#      눈,눈썹,볼,입 부분만 잘라 붙인다.
#   1) crop  : 얼굴 요소만 들어가는 상자 (머리 외곽선은 제외)
#   2) 정리  : 바탕(흰색/연노랑)과 가까운 픽셀은 투명하게 -> 압축 노이즈,회색 얼룩 제거
#              나머지는 2배 확대(LANCZOS) 후 살짝 선명하게
#   3) 배치  : 두 눈의 중간점이 텍스처의 얼굴 중심(u = 0.25)에 오도록 하고,
#              원본의 머리 폭이 텍스처에서 HEAD_WIDTH가 되도록 축소/확대 (세 캐릭터 비율 통일)
#   4) 좌우 반전: 구 바깥에서 보면 u가 커질수록 왼쪽이라 텍스처가 반전되어 보이므로 미리 뒤집어 둔다
# ----------------------------------------------------------------------------
from PIL import ImageChops, ImageOps

REF = os.path.join(HERE, 'ref')

# 이미지별 설정: crop 상자, 두 눈 중심 (x 왼쪽, x 오른쪽, y), 원본 머리 폭(px), 바탕색
REF_FACES = {
    'chiikawa':  {'crop': (92, 136, 412, 292), 'eyes': (188, 312, 212), 'head': 405, 'paper': (255, 255, 255)},
    'hachiware': {'crop': (95, 197, 388, 318), 'eyes': (185, 294, 247), 'head': 365, 'paper': (245, 245, 245)},
    'usagi':     {'crop': (130, 158, 300, 282), 'eyes': (180, 253, 228), 'head': 257, 'paper': (253, 239, 202)},
}
HEAD_WIDTH = 360               # 텍스처에서 머리 폭에 해당하는 크기 (px, 1024 기준)
EYE_Y = 250 + 6 * FACE         # 텍스처에서 눈 높이 (px)


def face_layer(name):
    cfg = REF_FACES[name]
    src = Image.open(os.path.join(REF, name + '_ref.png')).convert('RGB').crop(cfg['crop'])
    # 바탕색과의 차이로 투명도 결정: 차이 18 이하 -> 완전 투명, 70 이상 -> 불투명
    diff = ImageChops.difference(src, Image.new('RGB', src.size, cfg['paper'])).convert('L')
    alpha = diff.point(lambda d: 0 if d < 18 else (255 if d > 70 else int((d - 18) * 255 / 52)))
    layer = src.convert('RGBA')
    layer.putalpha(alpha)

    # 머리 폭 기준 배율 (SS배 해상도로 작업)
    left, right, ey = cfg['eyes']
    scale = HEAD_WIDTH / cfg['head'] * SS
    layer = layer.resize((int(layer.width * scale), int(layer.height * scale)), Image.LANCZOS)
    layer = layer.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
    layer = ImageOps.mirror(layer)

    # 붙일 위치: (눈 중간점)이 (CX, EYE_Y)에 오도록. 반전했으므로 x는 오른쪽 끝 기준으로 계산
    mid_x = ((left + right) / 2 - cfg['crop'][0]) * scale
    mid_x = layer.width - mid_x
    mid_y = (ey - cfg['crop'][1]) * scale
    return layer, (int(CX - mid_x), int(EYE_Y * SS - mid_y))


def paste_face(img, name):
    layer, pos = face_layer(name)
    img.alpha_composite(layer, pos)


def chiikawa():
    img, d = new_face((255, 255, 255, 255))
    paste_face(img, 'chiikawa')
    save(img, 'chiikawa_face.png')


def hachiware():
    img, d = new_face((255, 255, 255, 255))
    blue = (120, 168, 210, 255)
    # 머리 위 파란 무늬: 이마 가운데가 뾰족하게 올라간 V자 경계 (직접 그림)
    top_pts = []
    for px in range(0, W + 1, SS * 2):
        dx = (px - CX + W / 2) % W - W / 2                  # 얼굴 중심과의 거리 (px)
        t = min(abs(dx) / s(95), 1.0)
        y = (-130 + t * 105)                                # 가운데 -130 -> 옆 -25 (중심 기준 위쪽)
        top_pts.append((px, CY + s(y)))
    d.polygon([(0, 0)] + top_pts + [(W, 0)], fill=blue)
    paste_face(img, 'hachiware')
    save(img, 'hachiware_face.png')


def usagi():
    # 바탕을 우사기 몸 색(character.js bodyColor = 1.0, 0.92, 0.70)과 똑같이 칠한다
    img, d = new_face((255, 235, 179, 255))
    paste_face(img, 'usagi')
    save(img, 'usagi_face.png')


def tileable_strokes(N, base, n, color_fn, length, width, blur, seed):
    """가장자리에 걸친 획은 반대편에도 그려서 이음새 없이 반복(REPEAT)되게 한다."""
    random.seed(seed)
    img = Image.new('RGB', (N, N), base)
    d = ImageDraw.Draw(img)
    for _ in range(n):
        x, y = random.uniform(0, N), random.uniform(0, N)
        col = color_fn()
        L = random.uniform(*length)
        dx = random.uniform(-0.3, 0.3) * L
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                d.line([(x + ox, y + oy), (x + ox + L, y + oy + dx)], fill=col, width=width)
    # 흐림도 이음새가 안 생기게: 3x3으로 이어 붙여 흐린 뒤 가운데만 잘라낸다
    big = Image.new('RGB', (N * 3, N * 3))
    for i in range(3):
        for j in range(3):
            big.paste(img, (i * N, j * N))
    big = big.filter(ImageFilter.GaussianBlur(blur))
    return big.crop((N, N, 2 * N, 2 * N))


def sand():
    def col():
        g = random.randint(-22, 22)
        return (236 + g // 2, 214 + g // 2, 170 + g)
    img = tileable_strokes(256, (238, 216, 172), 2500, col, (1, 3), 2, 0.5, 11)
    img.save(os.path.join(OUT, 'sand.png'))
    print('saved sand.png')


def water():
    def col():
        g = random.randint(0, 40)
        return (150 + g, 205 + g // 2, 235)
    img = tileable_strokes(256, (110, 175, 220), 260, col, (10, 30), 2, 1.2, 5)
    img.save(os.path.join(OUT, 'water.png'))
    print('saved water.png')


def logwall():
    """통나무 벽: 한 장에 가로 통나무 4줄. 위아래로 갈수록 어둡게(둥근 느낌), 나뭇결은 가로로 이어지게."""
    N = 256
    random.seed(21)
    img = Image.new('RGB', (N, N))
    px = img.load()
    log_h = N // 4
    grain = [[random.uniform(-1, 1) for _ in range(N)] for _ in range(N)]
    for y in range(N):
        t = (y % log_h) / log_h                     # 통나무 한 줄 안에서 0~1
        shade = 1.0 - 0.55 * (2 * t - 1) ** 4        # 가운데 밝고 위아래 어둡게
        if t < 0.04 or t > 0.96:                     # 통나무 사이 틈
            shade *= 0.45
        for x in range(N):
            g = 0.06 * grain[y][x] + 0.05 * grain[y][(x * 7) % N]
            r = 0.62 + g
            px[x, y] = (int(255 * r * shade), int(170 * r * shade), int(105 * r * shade))
    # 가로 나뭇결 선 (좌우로 감싸서 이음새 없음)
    d = ImageDraw.Draw(img)
    for _ in range(60):
        y = random.uniform(0, N)
        x = random.uniform(0, N)
        L = random.uniform(40, 140)
        col = (110, 70, 40)
        for ox in (-N, 0, N):
            d.line([(x + ox, y), (x + ox + L, y + random.uniform(-1, 1))], fill=col, width=1)
    big = Image.new('RGB', (N * 3, N * 3))
    for i in range(3):
        for j in range(3):
            big.paste(img, (i * N, j * N))
    img = big.filter(ImageFilter.GaussianBlur(0.6)).crop((N, N, 2 * N, 2 * N))
    img.save(os.path.join(OUT, 'logwall.png'))
    print('saved logwall.png')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    import sys
    if sys.argv[1:] == ['logwall']:
        logwall()
        sys.exit()
    chiikawa()
    hachiware()
    usagi()
    sand()
    water()
    logwall()
