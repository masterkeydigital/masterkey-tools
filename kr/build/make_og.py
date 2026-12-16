#!/usr/bin/env python3
"""kr/og-image.png (1200x630)을 다시 만듭니다.
   python3 build/make_og.py
   크림 페이퍼 · 세이지 · 먹색. 한글 폰트는 Noto Sans/Serif CJK KR."""
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
SANS = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf"

PAPER = (245, 241, 230)
CARD = (255, 253, 248)
INK = (31, 36, 29)
INK2 = (74, 80, 68)
INK3 = (102, 108, 94)
SAGE = (95, 114, 89)
SAGE_DEEP = (59, 74, 58)
SAGE_LIGHT = (147, 165, 139)
LINE = (217, 210, 192)

W, H = 1200, 630


def font(path, size):
    return ImageFont.truetype(path, size)


def track_text(draw, xy, text, fnt, fill, tracking=0):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += draw.textlength(ch, font=fnt) + tracking


def main():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # 위쪽 세이지 띠
    d.rectangle([0, 0, W, 6], fill=SAGE_DEEP)

    # 오른쪽 위 큰 숫자 3 (장식)
    big = font(SERIF, 420)
    d.text((905, 70), "3", font=big, fill=(255, 253, 248))
    d.text((905, 70), "3", font=big, fill=None, stroke_width=0)
    d.text((905, 70), "3", font=big, fill=(224, 219, 205))

    # 브랜드
    track_text(d, (80, 62), "MASTERKEY", font(SANS, 20), INK3, 4.2)
    d.line([80, 96, 100, 96], fill=SAGE, width=2)
    d.text((112, 88), "무료 계산기 · 한국", font=font(SANS, 19), fill=INK3)

    # 제목
    title1 = font(SERIF, 62)
    title2 = font(SERIF, 62)
    d.text((80, 150), "세금과 마진,", font=title1, fill=INK)
    d.text((80, 230), "계산해 두면", font=title2, fill=SAGE_DEEP)
    d.text((80, 310), "덜 놀랍니다.", font=title2, fill=INK)

    # 부제
    d.text((80, 402), "떼인 3.3%의 5월 환급액, 한 건 팔 때 남는 돈,", font=font(SANS, 24), fill=INK2)
    d.text((80, 438), "분리과세와 종합과세 중 유리한 쪽.", font=font(SANS, 24), fill=INK2)

    # 세 칩
    chips = ["부가세·3.3% 환급", "셀러 마진·ROAS", "임대소득세 비교"]
    chip_font = font(SANS, 20)
    x = 80
    y = 496
    for chip in chips:
        width = int(d.textlength(chip, font=chip_font)) + 34
        d.rectangle([x, y, x + width, y + 44], fill=CARD, outline=LINE, width=1)
        d.text((x + 17, y + 10), chip, font=chip_font, fill=INK)
        x += width + 12

    # 아래 괘선과 주소
    d.line([80, 578, W - 80, 578], fill=LINE, width=1)
    d.text((80, 590), "masterkeydigital.github.io/masterkey-tools/kr/", font=font(SANS, 17), fill=INK3)
    d.text((W - 80 - int(d.textlength("무료 · 회원가입 없음", font=font(SANS, 17))), 590),
           "무료 · 회원가입 없음", font=font(SANS, 17), fill=SAGE)

    out = ROOT / "og-image.png"
    img.save(out, "PNG", optimize=True)
    print("saved", out, out.stat().st_size)


if __name__ == "__main__":
    main()
