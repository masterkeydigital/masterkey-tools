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

    # 오른쪽 위 큰 숫자 5 (장식)
    big = font(SERIF, 420)
    d.text((905, 70), "5", font=big, fill=(255, 253, 248))
    d.text((905, 70), "5", font=big, fill=None, stroke_width=0)
    d.text((905, 70), "5", font=big, fill=(224, 219, 205))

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
    d.text((80, 438), "분리과세 vs 종합과세, 시술·카페 메뉴 한 건의 이익.", font=font(SANS, 24), fill=INK2)

    # 다섯 칩 (한 줄에 들어가도록 글자를 조금 줄인다)
    chips = ["부가세·3.3% 환급", "셀러 마진·ROAS", "임대소득세 비교", "1인샵 시술 원가", "카페 원가·손익분기"]
    chip_font = font(SANS, 17)
    x = 80
    y = 496
    for chip in chips:
        width = int(d.textlength(chip, font=chip_font)) + 24
        d.rectangle([x, y, x + width, y + 44], fill=CARD, outline=LINE, width=1)
        d.text((x + 12, y + 12), chip, font=chip_font, fill=INK)
        x += width + 8
    print("hub chips end at x =", x - 8)

    # 아래 괘선과 주소
    d.line([80, 578, W - 80, 578], fill=LINE, width=1)
    d.text((80, 590), "masterkeydigital.github.io/masterkey-tools/kr/", font=font(SANS, 17), fill=INK3)
    d.text((W - 80 - int(d.textlength("무료 · 회원가입 없음", font=font(SANS, 17))), 590),
           "무료 · 회원가입 없음", font=font(SANS, 17), fill=SAGE)

    out = ROOT / "og-image.png"
    img.save(out, "PNG", optimize=True)
    print("saved", out, out.stat().st_size)

    for key in TOOLS:
        make_tool_og(key)


TOOLS = {
    "tax": {
        "number": "01",
        "title": ["부가세와 3.3%,", "5월에 돌려받는지"],
        "invert": [1],
        "size": 60,
        "sub": ["반기 부가세 · 종합소득세 · 원천징수", "환급인지 추가납부인지 한 화면에서"],
        "chips": ["프리랜서", "일반·간이과세", "3.3% 환급"],
        "url": "masterkeydigital.github.io/masterkey-tools/kr/tax/",
    },
    "seller": {
        "number": "02",
        "title": ["한 건 팔면,", "얼마가 남는지"],
        "invert": [1],
        "size": 60,
        "sub": ["수수료 · 원가 · 배송비 · 광고비를 빼고", "광고 한도(손익분기 ROAS)까지"],
        "chips": ["스마트스토어", "쿠팡", "손익분기 ROAS"],
        "url": "masterkeydigital.github.io/masterkey-tools/kr/seller/",
    },
    "landlord": {
        "number": "03",
        "title": ["분리과세와 종합과세,", "어디가 유리한지"],
        "invert": [1],
        "size": 52,
        "sub": ["월세 소득 세액을 같은 조건에서 비교", "등록임대 경비 60% · 기본공제까지"],
        "chips": ["분리과세 14%", "종합과세 6~45%", "절약액 계산"],
        "url": "masterkeydigital.github.io/masterkey-tools/kr/landlord/",
    },
    "beauty": {
        "number": "04",
        "title": ["한 시술이 한 시간에", "얼마를 남기는지"],
        "invert": [1],
        "size": 52,
        "sub": ["정가 · 재료비 · 카드수수료 · 인센티브를 빼고", "시간당 공헌이익과 목표 마진 권장 정가"],
        "chips": ["1인샵", "시간당 공헌이익", "추천·양호·주의·적자"],
        "url": "masterkeydigital.github.io/masterkey-tools/kr/beauty/",
    },
    "cafe": {
        "number": "05",
        "title": ["메뉴 한 잔이", "얼마를 남기는지"],
        "invert": [1],
        "size": 60,
        "sub": ["레시피 원가 · 로스율 · 배달앱 수수료를 빼고", "손익분기 잔수와 하루 필요 잔수"],
        "chips": ["카페·베이커리", "레시피 원가", "배달앱 수수료", "손익분기 잔수"],
        "url": "masterkeydigital.github.io/masterkey-tools/kr/cafe/",
    },
}


def make_tool_og(key):
    spec = TOOLS[key]
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    d.rectangle([0, 0, W, 6], fill=SAGE_DEEP)

    big = font(SERIF, 300)
    number_w = int(d.textlength(spec["number"], font=big))
    d.text((W - 70 - number_w, 168), spec["number"], font=big, fill=(224, 219, 205))

    track_text(d, (80, 62), "MASTERKEY", font(SANS, 20), INK3, 4.2)
    d.line([80, 96, 100, 96], fill=SAGE, width=2)
    d.text((112, 88), "무료 계산기 · 한국", font=font(SANS, 19), fill=INK3)

    title_font = font(SERIF, spec["size"])
    y = 150
    for index, line in enumerate(spec["title"]):
        fill = SAGE_DEEP if index in spec["invert"] else INK
        d.text((80, y), line, font=title_font, fill=fill)
        y += int(spec["size"] * 1.28)

    sub_font = font(SANS, 24)
    y = 402
    for line in spec["sub"]:
        d.text((80, y), line, font=sub_font, fill=INK2)
        y += 36

    chip_font = font(SANS, 20)
    x = 80
    for chip in spec["chips"]:
        width = int(d.textlength(chip, font=chip_font)) + 34
        d.rectangle([x, 496, x + width, 540], fill=CARD, outline=LINE, width=1)
        d.text((x + 17, 506), chip, font=chip_font, fill=INK)
        x += width + 12

    d.line([80, 578, W - 80, 578], fill=LINE, width=1)
    d.text((80, 590), spec["url"], font=font(SANS, 17), fill=INK3)
    free = "무료 · 회원가입 없음"
    d.text((W - 80 - int(d.textlength(free, font=font(SANS, 17))), 590), free, font=font(SANS, 17), fill=SAGE)

    out = ROOT / key / "og-image.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    print("saved", out.relative_to(ROOT), out.stat().st_size)


if __name__ == "__main__":
    main()
