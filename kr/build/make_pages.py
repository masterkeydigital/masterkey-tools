#!/usr/bin/env python3
"""kr/{tax,seller,landlord}/index.html 을 만듭니다.

계산기 패널 마크업은 kr/index.html 의 #panel-tax / #panel-seller / #panel-landlord
한 곳에서만 관리하고(허브와 전용 페이지가 서로 달라지지 않도록), 페이지별 제목·설명·
본문·FAQ 는 build/pages/*.html 템플릿에 둡니다.

사용법:
    cd kr && python3 build/make_pages.py          # 생성
    cd kr && python3 build/make_pages.py --check  # 생성 결과가 저장본과 같은지만 확인

테스트(kr/test/pages.tests.js)도 같은 방식으로 패널을 뽑아 비교하므로,
허브 패널을 고친 뒤 이 스크립트를 다시 돌리지 않으면 테스트가 실패합니다.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
HUB = ROOT / "index.html"
TEMPLATES = ROOT / "build" / "pages"

PAGES = {
    "tax": "부가세·3.3%",
    "seller": "셀러 마진·ROAS",
    "landlord": "임대소득세",
    "beauty": "1인샵 원가",
    "cafe": "카페 원가",
    "fixed-cost": "고정비 절약",
}

PLACEHOLDER = "{{PANEL}}"

# 허브 패널에만 있는 '전용 페이지에서 크게 보기' 링크. 전용 페이지에서는 자기 자신을 가리키므로 뺀다.
PANEL_ONLY_LINK = re.compile(r'[ \t]*<p class="panel-link">.*?</p>\n?', re.S)


def panel_inner(html: str, key: str) -> str:
    """#panel-{key} 의 여는 태그와 닫는 태그 사이 내용을 그대로 돌려준다."""
    open_tag = re.compile(r'<section class="panel" id="panel-' + key + r'"[^>]*>', re.S)
    match = open_tag.search(html)
    if not match:
        raise SystemExit("panel-%s 를 %s 에서 찾지 못했습니다." % (key, HUB))

    body = html[match.end():]
    depth = 1
    for token in re.finditer(r"<(/?)section\b", body):
        depth += -1 if token.group(1) else 1
        if depth == 0:
            body_html = body[: token.start()].strip("\n")
            return PANEL_ONLY_LINK.sub("", body_html).strip("\n")
    raise SystemExit("panel-%s 의 닫는 태그를 찾지 못했습니다." % key)


def render(key: str, hub_html: str) -> str:
    template = (TEMPLATES / (key + ".html")).read_text(encoding="utf-8")
    if template.count(PLACEHOLDER) != 1:
        raise SystemExit("%s.html 에 %s 가 정확히 한 번 있어야 합니다." % (key, PLACEHOLDER))
    return template.replace(PLACEHOLDER, panel_inner(hub_html, key))


def main() -> int:
    hub_html = HUB.read_text(encoding="utf-8")
    check_only = "--check" in sys.argv[1:]
    stale = []
    for key, label in PAGES.items():
        out = ROOT / key / "index.html"
        html = render(key, hub_html)
        if check_only:
            current = out.read_text(encoding="utf-8") if out.exists() else None
            if current != html:
                stale.append(key)
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(html, encoding="utf-8")
        print("saved", out.relative_to(ROOT), "(%s)" % label, len(html), "bytes")

    if check_only:
        if stale:
            print("오래된 페이지:", ", ".join(stale))
            return 1
        print("생성 페이지가 모두 최신입니다.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
