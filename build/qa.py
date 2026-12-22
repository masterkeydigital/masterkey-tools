#!/usr/bin/env python3
"""Structural QA for the funnel page: markup, ARIA wiring, CSS, schema, links.

Usage: python3 build/qa.py
Exit code 0 means no errors (warnings are listed but do not fail the run).
"""
import json
import pathlib
import re
import sys
import html as htmllib
from html.parser import HTMLParser

import tinycss2

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML_PATH = ROOT / "index.html"
CSS_PATH = ROOT / "assets" / "style.css"
JS_PATH = ROOT / "assets" / "app.js"

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

errors = []
warnings = []


class Collector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.ids = []
        self.classes = []
        self.tag_counts = {}
        self.headings = []
        self.labels_for = []
        self.aria_refs = []
        self.imgs = []
        self.links = []
        self.inputs = []
        self.scripts = []
        self.in_script = False
        self.script_type = None
        self.script_body = []
        self._heading = None
        self._heading_text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tag_counts[tag] = self.tag_counts.get(tag, 0) + 1
        if tag not in VOID:
            self.stack.append((tag, self.getpos()))
        if attrs.get("id"):
            self.ids.append(attrs["id"])
        for cls in (attrs.get("class") or "").split():
            self.classes.append(cls)
        if attrs.get("for"):
            self.labels_for.append(attrs["for"])
        for name in ("aria-controls", "aria-labelledby", "aria-describedby"):
            if attrs.get(name):
                self.aria_refs.extend(attrs[name].split())
        if tag == "img":
            self.imgs.append(attrs)
        if tag == "a":
            self.links.append(attrs)
        if tag == "input":
            self.inputs.append(attrs)
        if tag == "script":
            self.in_script = True
            self.script_type = "src" if attrs.get("src") else (attrs.get("type") or "text/javascript")
            self.script_body = []
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self._heading = tag
            self._heading_text = []

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self.stack:
            open_tag, pos = self.stack.pop()
            if open_tag != tag:
                errors.append(f"tag mismatch: </{tag}> at {self.getpos()} closes <{open_tag}> opened at {pos}")
        if tag == "script" and self.in_script:
            self.in_script = False
            self.scripts.append((self.script_type, "".join(self.script_body)))
        if tag == self._heading:
            self.headings.append((tag, "".join(self._heading_text).strip()))
            self._heading = None

    def handle_data(self, data):
        if self.in_script:
            self.script_body.append(data)
        if self._heading is not None:
            self._heading_text.append(data)


def css_classes():
    text = CSS_PATH.read_text(encoding="utf-8")
    rules = tinycss2.parse_stylesheet(text, skip_comments=True, skip_whitespace=True)
    parse_errors = [r for r in rules if r.type == "error"]
    for err in parse_errors:
        errors.append(f"CSS parse error: {err.message} (line {err.source_line})")

    classes = set()
    declarations = 0

    def walk(nodes):
        nonlocal declarations
        for node in nodes:
            if node.type == "qualified-rule":
                for cls in re.findall(r"\.([A-Za-z0-9_-]+)", tinycss2.serialize(node.prelude)):
                    classes.add(cls)
            elif node.type == "at-rule" and node.content is not None:
                walk(tinycss2.parse_rule_list(node.content, skip_comments=True, skip_whitespace=True))
            elif node.type == "declaration":
                declarations += 1

    walk(rules)
    body_text = re.sub(r"\{[^{}]*\}", lambda m: m.group(0), text)
    declarations += len(re.findall(r"[a-z-]+\s*:", body_text)) - len(parse_errors) - declarations
    return classes


def main():
    raw = HTML_PATH.read_text(encoding="utf-8")
    parser = Collector()
    parser.feed(raw)

    if parser.stack:
        for tag, pos in parser.stack:
            errors.append(f"unclosed <{tag}> opened at {pos}")

    ids = parser.ids
    duplicates = {i for i in ids if ids.count(i) > 1}
    for dup in duplicates:
        errors.append(f"duplicate id: {dup}")

    for target in parser.labels_for:
        if target not in ids:
            errors.append(f"label for=\"{target}\" has no matching element")

    for ref in parser.aria_refs:
        if ref not in ids:
            errors.append(f"aria reference to missing id: {ref}")

    # ids the script reaches for
    js = JS_PATH.read_text(encoding="utf-8")
    for target in set(re.findall(r"el\('([^']+)'\)", js)):
        if target not in ids:
            errors.append(f"app.js refers to missing id: {target}")

    # assets referenced from HTML must exist (ignore ?v= cache-busting queries)
    for path in set(re.findall(r'(?:src|href)="(assets/[^"]+)"', raw)):
        file_path = path.split("?", 1)[0].split("#", 1)[0]
        if not (ROOT / file_path).exists():
            errors.append(f"missing asset: {path}")

    # images need alt attributes
    for img in parser.imgs:
        if "alt" not in img:
            errors.append(f"img without alt: {img.get('src')}")

    # scripts: only our own file, and json-ld must parse
    faq_schema = None
    for kind, body in parser.scripts:
        if kind == "application/ld+json":
            try:
                data = json.loads(body)
            except json.JSONDecodeError as exc:
                errors.append(f"JSON-LD does not parse: {exc}")
                continue
            if data.get("@type") == "WebApplication":
                for key in ("name", "description", "applicationCategory", "offers", "url"):
                    if key not in data:
                        errors.append(f"WebApplication schema missing {key}")
                if data["offers"].get("price") != "0":
                    errors.append("WebApplication offer is not free")
            elif data.get("@type") == "FAQPage":
                count = len(data.get("mainEntity", []))
                if count < 2:
                    errors.append("FAQPage has fewer than two questions")
                faq_schema = data
            else:
                warnings.append(f"extra JSON-LD block: {data.get('@type')}")
        elif kind != "src":
            errors.append(f"unexpected inline script type: {kind}")

    # the visible FAQ and the FAQPage JSON-LD must say the same thing, word for word
    faq_visible = []
    for item in re.finditer(r'<div class="faq-item">\s*<h3>(.*?)</h3>\s*<p>(.*?)</p>\s*</div>', raw, re.S):
        question = htmllib.unescape(re.sub(r"<[^>]+>", "", item.group(1))).strip()
        answer = htmllib.unescape(re.sub(r"<[^>]+>", "", item.group(2))).strip()
        faq_visible.append((question, answer))
    if faq_schema is None:
        errors.append("no FAQPage JSON-LD block")
    else:
        entities = faq_schema.get("mainEntity", [])
        if len(entities) != len(faq_visible):
            errors.append(f"FAQPage lists {len(entities)} questions but the visible FAQ has {len(faq_visible)}")
        else:
            for index, (entity, (question, answer)) in enumerate(zip(entities, faq_visible), 1):
                name = str(entity.get("name", "")).strip()
                text = str(entity.get("acceptedAnswer", {}).get("text", "")).strip()
                if name != question:
                    errors.append(f"FAQ {index} question differs from JSON-LD: {question!r} vs {name!r}")
                if text != answer:
                    errors.append(f"FAQ {index} answer differs from JSON-LD: {answer[:70]!r} vs {text[:70]!r}")

    # external resources: fonts and styles must be local
    for match in re.findall(r'<link[^>]+href="([^"]+)"', raw):
        if match.startswith("http") and "__SITE_URL__" not in match:
            warnings.append(f"external link tag: {match}")

    # headings
    h1s = [h for h in parser.headings if h[0] == "h1"]
    if len(h1s) != 1:
        errors.append(f"expected exactly one h1, found {len(h1s)}")
    for heading in parser.headings:
        if not heading[1]:
            errors.append(f"empty {heading[0]}")

    # title and description length
    title = re.search(r"<title>(.*?)</title>", raw, re.S).group(1).strip()
    desc = re.search(r'<meta name="description" content="([^"]*)"', raw).group(1)
    if not 30 <= len(title) <= 70:
        warnings.append(f"title length {len(title)}: {title}")
    if not 110 <= len(desc) <= 170:
        warnings.append(f"description length {len(desc)}")

    # CSS coverage
    css = css_classes()
    html_classes = set(parser.classes)
    js_classes = set(re.findall(r"h\('[a-z]+', '([^']+)'", js)) | set(re.findall(r"'(bar-fill[^']*)'", js))
    js_classes = {c for part in js_classes for c in part.split()}
    unused_in_css = sorted(html_classes - css - {"is-muted"})
    for cls in unused_in_css:
        warnings.append(f"class used in HTML but not styled: {cls}")
    undefined = sorted((html_classes | js_classes) - css - {""})
    for cls in undefined:
        warnings.append(f"class in markup/script with no CSS rule: {cls}")

    # placeholders that must be replaced at deploy time
    tokens = raw.count("__SITE_URL__")
    if tokens:
        warnings.append(f"__SITE_URL__ appears {tokens} times: replace with the live domain before publishing")

    # estate & probate distribution estimator (tab 7)
    estate_ids = [
        "tab-estate", "panel-estate", "est-assets", "est-debts", "est-advances",
        "est-b1-name", "est-b1-share", "est-b2-name", "est-b2-share",
        "est-b3-name", "est-b3-share", "est-b4-name", "est-b4-share",
        "est-reset", "est-headline", "est-headline-line",
        "est-assets-val", "est-assets-note", "est-debts-val", "est-debts-note",
        "est-net-val", "est-net-note", "est-advances-val", "est-advances-note",
        "est-shares-val", "est-shares-note", "est-unallocated-val", "est-unallocated-note",
        "est-b1-row", "est-b2-row", "est-b3-row", "est-b4-row",
        "est-b1-out-name", "est-b1-out-note", "est-b1-out-amount",
        "est-b2-out-name", "est-b2-out-note", "est-b2-out-amount",
        "est-b3-out-name", "est-b3-out-note", "est-b3-out-amount",
        "est-b4-out-name", "est-b4-out-note", "est-b4-out-amount",
        "est-warning", "est-live",
    ]
    for target in estate_ids:
        if target not in ids:
            errors.append(f"estate estimator missing id: {target}")

    # every tab points at a panel that exists and every panel is labelled by its tab
    for match in re.finditer(r'<button[^>]*id="tab-[^"]+"[^>]*aria-controls="([^"]+)"', raw):
        if match.group(1) not in ids:
            errors.append(f"tab aria-controls missing panel: {match.group(1)}")
    for match in re.finditer(r'<section[^>]*id="(panel-[^"]+)"[^>]*aria-labelledby="([^"]+)"', raw):
        if match.group(2) not in ids:
            errors.append(f"panel aria-labelledby missing tab: {match.group(2)}")

    # the estate workbook is linked on Gumroad, Ko-fi and Payhip
    for url in (
        "https://hennak6.gumroad.com/l/2027-estate-settlement-probate-workbook",
        "https://ko-fi.com/s/75d77b980f",
        "https://payhip.com/b/vpZRE",
    ):
        if url not in raw:
            errors.append(f"estate workbook link missing: {url}")

    # paid Gumroad product links carry ?code=2027LAUNCH; free ones and store links do not
    paid_gumroad = [
        a.get("href", "") for a in parser.links
        if a.get("href", "").startswith("https://hennak6.gumroad.com/l/")
        and "/l/free-" not in a.get("href", "")
    ]
    if len(paid_gumroad) < 70:
        errors.append(f"paid Gumroad product links: expected 70+, found {len(paid_gumroad)}")
    for link in paid_gumroad:
        if not link.endswith("?code=2027LAUNCH"):
            errors.append(f"paid Gumroad link missing ?code=2027LAUNCH: {link}")
    for link in parser.links:
        href = link.get("href", "")
        if href.startswith("https://hennak6.gumroad.com/l/free-") and "?" in href:
            errors.append(f"free Gumroad link carries a query: {href}")

    # Korean pages: the new cross-border margin ledger card on /kr/seller/ and the hub
    kr_seller = ROOT / "kr" / "seller" / "index.html"
    kr_hub = ROOT / "kr" / "index.html"
    for path in (kr_seller, kr_hub):
        if not path.exists():
            errors.append(f"missing Korean page: {path.relative_to(ROOT)}")
            continue
        text = path.read_text(encoding="utf-8")
        if "https://www.latpeed.com/products/VGqp_" not in text:
            errors.append(f"missing VGqp_ product link in {path.relative_to(ROOT)}")
        if "2027 구매대행·위탁판매 통합 마진 장부" not in text:
            errors.append(f"missing cross-border ledger card in {path.relative_to(ROOT)}")
    if kr_seller.exists():
        seller_text = kr_seller.read_text(encoding="utf-8")
        if seller_text.count("https://www.latpeed.com/products/VGqp_") < 4:
            errors.append("the /kr/seller/ page should link VGqp_ in the result card, CTA and footer")
        if seller_text.count('class="result-rec"') != 5:
            errors.append("the /kr/seller/ page should carry five result-rec cards")
        if "https://www.latpeed.com/products/xG7fh" not in seller_text:
            errors.append("the /kr/seller/ page should link the Apify 2 + seller margin bundle (xG7fh)")
        if "2027 셀러 가격·재고 무인 모니터 + 마진 자동 계산 번들" not in seller_text:
            errors.append("the /kr/seller/ page is missing the Apify 2 bundle card title")
        if "https://www.latpeed.com/products/EEXmK" not in seller_text:
            errors.append("the /kr/seller/ page should link the Apify 1 SEO audit bundle (EEXmK)")
        if "2027 SEO·OG·가격 페이지 무인 감사 번들 (Apify 1호 + 체크리스트·대시보드)" not in seller_text:
            errors.append("the /kr/seller/ page is missing the Apify 1 bundle card title")
        if seller_text.index("https://www.latpeed.com/products/EEXmK") < seller_text.index("https://www.latpeed.com/products/xG7fh"):
            errors.append("the Apify 1 bundle card should follow the Apify 2 bundle card on /kr/seller/")
        if "https://www.latpeed.com/products/TiCU4" not in seller_text:
            errors.append("the /kr/seller/ page should link the Anti-Leak Scanner (TiCU4)")
        if "마스터키 디지털 상품 유출 감시 스캐너 + DMCA·저작권법 중단요청서 팩 (2027)" not in seller_text:
            errors.append("the /kr/seller/ page is missing the Anti-Leak Scanner card title")
        if seller_text.index("https://www.latpeed.com/products/TiCU4") < seller_text.index("https://www.latpeed.com/products/EEXmK"):
            errors.append("the Anti-Leak Scanner card should follow the Apify 1 bundle card on /kr/seller/")
    if kr_hub.exists():
        hub_seller_text = kr_hub.read_text(encoding="utf-8")
        if "https://www.latpeed.com/products/xG7fh" not in hub_seller_text:
            errors.append("the Korean hub seller panel should link the Apify 2 bundle (xG7fh)")
        if "https://www.latpeed.com/products/EEXmK" not in hub_seller_text:
            errors.append("the Korean hub should link the Apify 1 SEO audit bundle (EEXmK)")
        recs_start = hub_seller_text.find('<div class="recs-grid">')
        recs_end = hub_seller_text.find('<p class="recs-store">')
        if recs_start == -1 or recs_end == -1 or "https://www.latpeed.com/products/EEXmK" not in hub_seller_text[recs_start:recs_end]:
            errors.append("the Korean hub recommended grid should carry the Apify 1 bundle card (EEXmK)")
        if "https://www.latpeed.com/products/TiCU4" not in hub_seller_text:
            errors.append("the Korean hub should link the Anti-Leak Scanner (TiCU4)")
        if recs_start == -1 or recs_end == -1 or "https://www.latpeed.com/products/TiCU4" not in hub_seller_text[recs_start:recs_end]:
            errors.append("the Korean hub recommended grid should carry the Anti-Leak Scanner card (TiCU4)")

    # the Apify 2 + seller margin bundle is linked on Gumroad, Payhip and Ko-fi on the English site
    for url in (
        "https://hennak6.gumroad.com/l/apify2-seller-margin-bundle?code=2027LAUNCH",
        "https://payhip.com/b/7Jw4A",
        "https://ko-fi.com/s/d0ccf08489",
    ):
        if url not in raw:
            errors.append(f"Apify 2 bundle link missing: {url}")
    if "Apify Price Monitor + Seller Margin Automation Bundle" not in raw:
        errors.append("the Apify 2 bundle card title is missing on index.html")
    if not re.search(r'id="rec-apify2-badge"[^>]*data-expires="2026-12-24T00:00:00\+09:00"', raw):
        errors.append("the Apify 2 bundle offer badge is missing its expiry")

    # the Apify 1 SEO audit bundle is linked on Gumroad, Payhip and Ko-fi on the English site
    for url in (
        "https://hennak6.gumroad.com/l/apify1-seo-audit-bundle?code=2027LAUNCH",
        "https://payhip.com/b/k06Kt",
        "https://ko-fi.com/s/d1a13c9543",
    ):
        if url not in raw:
            errors.append(f"Apify 1 bundle link missing: {url}")
    if raw.count("Apify SEO, Open Graph &amp; Pricing Page Audit Bundle") < 2:
        errors.append("the Apify 1 bundle card title is missing on index.html (SaaS and seller panels)")
    for badge in ("rec-saas-apify1-badge", "rec-apify1-badge"):
        if not re.search(r'id="' + badge + r'"[^>]*data-expires="2026-12-24T00:00:00\+09:00"', raw):
            errors.append(f"the Apify 1 bundle offer badge is missing its expiry: {badge}")
    for prefix in ("rec-saas-apify1", "rec-apify1"):
        for suffix in ("promo", "base", "was"):
            target = prefix + "-" + suffix
            if f'id="{target}"' not in raw:
                errors.append(f"the Apify 1 bundle offer is missing id={target}")
    if "<s id=\"rec-saas-apify1-was\">$49</s> $39.20" not in raw or "<s id=\"rec-apify1-was\">$49</s> $39.20" not in raw:
        errors.append("the Apify 1 bundle cards should show the $49 → $39.20 launch price")
    if "<span class=\"offer-base\" id=\"rec-saas-apify1-base\" hidden>$49</span>" not in raw or "<span class=\"offer-base\" id=\"rec-apify1-base\" hidden>$49</span>" not in raw:
        errors.append("the Apify 1 bundle cards should carry the plain $49 price")

    # the Anti-Leak Scanner is linked on Gumroad, Payhip and Ko-fi on the English site
    for url in (
        "https://hennak6.gumroad.com/l/anti-leak-scanner-dmca-pack?code=2027LAUNCH",
        "https://payhip.com/b/krwS7",
        "https://ko-fi.com/s/56af52ce62",
    ):
        if url not in raw:
            errors.append(f"Anti-Leak Scanner link missing: {url}")
    if raw.count("Digital Product Anti-Leak Scanner &amp; DMCA Takedown Pack (2027)") < 2:
        errors.append("the Anti-Leak Scanner card title is missing on index.html (seller panel and recommended grid)")
    for prefix in ("rec-antileak", "recard-antileak"):
        if not re.search(r'id="' + prefix + r'-badge"[^>]*data-expires="2026-12-24T00:00:00\+09:00"', raw):
            errors.append(f"the Anti-Leak Scanner offer badge is missing its expiry: {prefix}")
        for suffix in ("promo", "base", "was", "pro"):
            target = prefix + "-" + suffix
            if f'id="{target}"' not in raw:
                errors.append(f"the Anti-Leak Scanner offer is missing id={target}")
    if "<s id=\"rec-antileak-was\">$29</s> $23.20" not in raw or "<s id=\"recard-antileak-was\">$29</s> $23.20" not in raw:
        errors.append("the Anti-Leak Scanner cards should show the $29 to $23.20 launch price")
    if "<span class=\"offer-base\" id=\"rec-antileak-base\" hidden>$29 Standard · $79 Pro</span>" not in raw or "<span class=\"offer-base\" id=\"recard-antileak-base\" hidden>$29 Standard · $79 Pro</span>" not in raw:
        errors.append("the Anti-Leak Scanner cards should carry the plain $29 Standard · $79 Pro price")

    # contractor bid & job margin calculator (tab 8)
    contractor_ids = [
        "tab-contractor", "panel-contractor",
        "cb-hours", "cb-rate", "cb-materials", "cb-sub", "cb-other",
        "cb-overhead", "cb-contingency", "cb-margin", "cb-bid", "cb-reset",
        "cb-headline-label", "cb-headline", "cb-headline-line",
        "cb-labor", "cb-labor-note", "cb-other-costs", "cb-other-costs-note",
        "cb-base", "cb-base-note", "cb-contingency-val", "cb-contingency-note",
        "cb-overhead-val", "cb-overhead-note", "cb-total", "cb-total-note",
        "cb-recommended", "cb-recommended-note", "cb-profit", "cb-profit-note",
        "cb-margin-val", "cb-margin-note", "cb-verdict", "cb-verdict-note",
        "cb-warning", "cb-live",
    ]
    for target in contractor_ids:
        if target not in ids:
            errors.append(f"contractor calculator missing id: {target}")

    # the contractor workbook is linked on Gumroad, Payhip and Ko-fi
    for url in (
        "https://hennak6.gumroad.com/l/2027-contractor-job-costing-workbook",
        "https://payhip.com/b/DmQLf",
        "https://ko-fi.com/s/e7588d442d",
    ):
        if url not in raw:
            errors.append(f"contractor workbook link missing: {url}")

    # Korean beauty calculator: hub panel, dedicated /kr/beauty/ page and the Latpeed product
    kr_beauty = ROOT / "kr" / "beauty" / "index.html"
    kr_beauty_template = ROOT / "kr" / "build" / "pages" / "beauty.html"
    if not kr_beauty.exists():
        errors.append("missing Korean page: kr/beauty/index.html")
    else:
        beauty_text = kr_beauty.read_text(encoding="utf-8")
        if beauty_text.count("https://www.latpeed.com/products/oaNQj") < 4:
            errors.append("the /kr/beauty/ page should link oaNQj in the result card, CTA and footer")
        if "https://www.latpeed.com/products/4-v6g" not in beauty_text:
            errors.append("the /kr/beauty/ page should link the Notion CRM template 4-v6g")
        if "17,900원" not in beauty_text or "24,900원" not in beauty_text:
            errors.append("the /kr/beauty/ page should show the Notion CRM price 17,900원 (list 24,900원)")
        if beauty_text.count('class="result-rec"') != 2:
            errors.append("the /kr/beauty/ page should carry two result-rec cards")
        if "1인샵 시술 원가·시간당 이익 계산기" not in beauty_text:
            errors.append("the /kr/beauty/ page is missing its title")
    if not kr_beauty_template.exists():
        errors.append("missing Korean template: kr/build/pages/beauty.html")
    for path in (kr_hub, kr_seller):
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        if "https://www.latpeed.com/products/oaNQj" not in text:
            errors.append(f"missing oaNQj product link in {path.relative_to(ROOT)}")
    if kr_hub.exists():
        hub_text = kr_hub.read_text(encoding="utf-8")
        for marker in ('id="panel-beauty"', 'id="tab-beauty"', 'href="beauty/"', "1인샵 시술 원가·시간당 이익 계산기", "https://www.latpeed.com/products/4-v6g", "17,900원"):
            if marker not in hub_text:
                errors.append(f"Korean hub missing beauty marker: {marker}")
    for key in ("tax", "seller", "landlord"):
        page_path = ROOT / "kr" / key / "index.html"
        if page_path.exists() and 'href="../beauty/"' not in page_path.read_text(encoding="utf-8"):
            errors.append(f"/kr/{key}/ should link the beauty calculator")

    # SaaS MRR, churn, LTV/CAC & runway calculator (tab 9)
    saas_ids = [
        "tab-saas", "panel-saas",
        "saas-customers", "saas-arpu", "saas-new", "saas-churn", "saas-reset",
        "saas-margin", "saas-cac", "saas-opex", "saas-cash", "saas-warning",
        "saas-headline-label", "saas-headline", "saas-headline-line",
        "saas-mrr", "saas-mrr-note", "saas-new-mrr", "saas-new-mrr-note",
        "saas-churned-mrr", "saas-churned-mrr-note", "saas-net-new", "saas-net-new-note",
        "saas-growth", "saas-growth-note", "saas-customers-next", "saas-customers-next-note",
        "saas-ltv", "saas-ltv-note", "saas-ltv-cac", "saas-ltv-cac-note",
        "saas-payback", "saas-payback-note", "saas-gross-profit", "saas-gross-profit-note",
        "saas-burn", "saas-burn-note", "saas-runway", "saas-runway-note",
        "saas-verdict", "saas-verdict-note", "saas-live",
    ]
    for target in saas_ids:
        if target not in ids:
            errors.append(f"SaaS calculator missing id: {target}")

    # the SaaS financial model is linked on Gumroad, Payhip and Ko-fi
    for url in (
        "https://hennak6.gumroad.com/l/2027-saas-mrr-churn-cohort-runway-model",
        "https://payhip.com/b/M5WGw",
        "https://ko-fi.com/s/24fa79daf9",
    ):
        if url not in raw:
            errors.append(f"SaaS financial model link missing: {url}")
    for badge in ("rec-saas-badge", "saas-badge", "recard-saas-badge"):
        if not re.search(r'id="' + badge + r'"[^>]*data-expires="2026-12-24T00:00:00\+09:00"', raw):
            errors.append(f"SaaS offer badge missing expiry: {badge}")

    # the Notion SaaS OS template is linked on Gumroad, Payhip and Ko-fi at $19.90
    for url in (
        "https://hennak6.gumroad.com/l/notion-saas-os-mrr-churn-runway",
        "https://payhip.com/b/f4T3k",
        "https://ko-fi.com/s/0f82ccac7d",
    ):
        if url not in raw:
            errors.append(f"Notion SaaS OS link missing: {url}")
    if "SaaS OS — MRR, Churn &amp; Runway (2027) · Notion Template" not in raw:
        errors.append("Notion SaaS OS product title missing")
    for badge in ("rec-saas-notion-badge", "saas-notion-badge", "recard-saas-notion-badge"):
        if not re.search(r'id="' + badge + r'"[^>]*data-expires="2026-12-24T00:00:00\+09:00"', raw):
            errors.append(f"Notion SaaS OS offer badge missing expiry: {badge}")

    # Korean cafe calculator: hub panel, dedicated /kr/cafe/ page and the Latpeed product DuesR
    kr_cafe = ROOT / "kr" / "cafe" / "index.html"
    kr_cafe_template = ROOT / "kr" / "build" / "pages" / "cafe.html"
    if not kr_cafe.exists():
        errors.append("missing Korean page: kr/cafe/index.html")
    else:
        cafe_text = kr_cafe.read_text(encoding="utf-8")
        if cafe_text.count("https://www.latpeed.com/products/DuesR") < 4:
            errors.append("the /kr/cafe/ page should link DuesR in the result card, CTA and footer")
        if "카페·베이커리·소형 음식점 메뉴 원가·손익분기 계산기" not in cafe_text:
            errors.append("the /kr/cafe/ page is missing its title")
        if "data-lead-url=\"kr\"" not in cafe_text or "https://www.latpeed.com/products/TeXQn" not in cafe_text:
            errors.append("the /kr/cafe/ page should carry the TeXQn lead magnet banner")
    if not kr_cafe_template.exists():
        errors.append("missing Korean template: kr/build/pages/cafe.html")
    for path in (kr_hub, kr_seller, kr_beauty, kr_cafe):
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        if "https://www.latpeed.com/products/DuesR" not in text:
            errors.append(f"missing DuesR product link in {path.relative_to(ROOT)}")
    if kr_hub.exists():
        hub_text = kr_hub.read_text(encoding="utf-8")
        for marker in ('id="panel-cafe"', 'id="tab-cafe"', 'href="cafe/"', "카페·베이커리·소형 음식점 메뉴 원가·손익분기 계산기", "무료 계산기 6종", "계산기 6종 — 전용 페이지"):
            if marker not in hub_text:
                errors.append(f"Korean hub missing cafe marker: {marker}")
        if "4종" in hub_text or "네 계산기" in hub_text:
            errors.append("Korean hub still carries a 4종 / 네 계산기 count")
        for marker in ('id="panel-fixed-cost"', 'id="tab-fixed-cost"', 'href="fixed-cost/"', "2027 고정비 절약 계산기", "https://kmong.com/gig/913775"):
            if marker not in hub_text:
                errors.append(f"Korean hub missing fixed-cost marker: {marker}")
    for key in ("tax", "seller", "landlord", "beauty", "cafe"):
        page_path = ROOT / "kr" / key / "index.html"
        if page_path.exists():
            page_text = page_path.read_text(encoding="utf-8")
            if key != "cafe" and 'href="../cafe/"' not in page_text:
                errors.append(f"/kr/{key}/ should link the cafe calculator")
            if key != "fixed-cost" and 'href="../fixed-cost/"' not in page_text:
                errors.append(f"/kr/{key}/ should link the fixed-cost calculator")
    sitemap_path = ROOT / "sitemap.xml"
    if sitemap_path.exists():
        sitemap_text = sitemap_path.read_text(encoding="utf-8")
        if "https://masterkeydigital.github.io/masterkey-tools/kr/cafe/" not in sitemap_text:
            errors.append("sitemap.xml is missing /kr/cafe/")
        if "https://masterkeydigital.github.io/masterkey-tools/kr/fixed-cost/" not in sitemap_text:
            errors.append("sitemap.xml is missing /kr/fixed-cost/")

    # Korean fixed-cost savings calculator: hub panel, dedicated /kr/fixed-cost/ page and the Kmung #913775 template
    kr_fixed = ROOT / "kr" / "fixed-cost" / "index.html"
    kr_fixed_template = ROOT / "kr" / "build" / "pages" / "fixed-cost.html"
    if not kr_fixed.exists():
        errors.append("missing Korean page: kr/fixed-cost/index.html")
    else:
        fixed_text = kr_fixed.read_text(encoding="utf-8")
        if fixed_text.count("https://kmong.com/gig/913775") < 4:
            errors.append("the /kr/fixed-cost/ page should link kmong #913775 in the result card, CTA and footer")
        if "2027 고정비 절약 계산기" not in fixed_text:
            errors.append("the /kr/fixed-cost/ page is missing its title")
        if "2027 고정비 절약 엑셀 자동 가계부 템플릿" not in fixed_text:
            errors.append("the /kr/fixed-cost/ page is missing the Kmung product title")
        for target in ("fixed-csv", "fixed-print", "fixed-dynamic-title", "fixed-headline", "fixed-three-year-fv"):
            if f'id="{target}"' not in fixed_text:
                errors.append(f"the /kr/fixed-cost/ page is missing id={target}")
    if not kr_fixed_template.exists():
        errors.append("missing Korean template: kr/build/pages/fixed-cost.html")

    # Korean AEO readiness diagnostic page: /kr/aeo/ + hub banner + sitemap + K-AEO Data links
    kr_aeo = ROOT / "kr" / "aeo" / "index.html"
    if not kr_aeo.exists():
        errors.append("missing Korean page: kr/aeo/index.html")
    else:
        aeo_text = kr_aeo.read_text(encoding="utf-8")
        for marker in (
            'id="panel-aeo"', 'id="aeo-headline"', 'id="aeo-csv"', 'id="aeo-print"',
            'id="aeo-dynamic-title"', 'id="aeo-dynamic-link"', 'id="aeo-cta-dynamic"',
            "https://masterkeydigital.github.io/k-aeo-data/#diagnose",
            "https://masterkeydigital.github.io/k-aeo-data/#pricing",
            "https://apify.com/masterkeydigital/naver-ai-visibility",
            "내 브랜드가 실제 네이버 AI 검색에서 몇 번 인용되는지 실측하려면?",
        ):
            if marker not in aeo_text:
                errors.append(f"the /kr/aeo/ page is missing marker: {marker}")
        if aeo_text.count("https://masterkeydigital.github.io/k-aeo-data/") < 3:
            errors.append("the /kr/aeo/ page should link K-AEO Data in the dynamic CTA, bottom CTA and deep-dive cards")
        if aeo_text.count("https://apify.com/masterkeydigital/naver-ai-visibility") < 3:
            errors.append("the /kr/aeo/ page should link the Apify Actor in the dynamic CTA, bottom CTA and deep-dive cards")
        if "https://kmong.com/gig/913775" not in aeo_text:
            errors.append("the /kr/aeo/ page should link the Kmong #913775 fixed-cost ledger in the footer")
        if "https://www.latpeed.com/products/EEXmK" not in aeo_text:
            errors.append("the /kr/aeo/ page should link the Apify 1 SEO audit bundle (EEXmK) as its paid kit card")
    if not (ROOT / "kr" / "aeo" / "app.js").exists():
        errors.append("missing Korean script: kr/aeo/app.js")
    if kr_hub.exists():
        hub_text = kr_hub.read_text(encoding="utf-8")
        for marker in ('href="aeo/"', 'class="aeo-banner"', "AI 검색 노출 준비도 무료 진단"):
            if marker not in hub_text:
                errors.append(f"Korean hub missing AEO marker: {marker}")
    if sitemap_path.exists():
        sitemap_text = sitemap_path.read_text(encoding="utf-8")
        if "https://masterkeydigital.github.io/masterkey-tools/kr/aeo/" not in sitemap_text:
            errors.append("sitemap.xml is missing /kr/aeo/")

    print(f"ids: {len(ids)}, classes in HTML: {len(html_classes)}, CSS selectors: {len(css)}")
    print(f"headings: {len(parser.headings)}, images: {len(parser.imgs)}, links: {len(parser.links)}, inputs: {len(parser.inputs)}")
    print(f"title: {title} ({len(title)} chars)")
    print(f"description: {len(desc)} chars")
    for warning in warnings:
        print(f"  WARN {warning}")
    for error in errors:
        print(f"  ERROR {error}")
    if errors:
        print(f"FAILED: {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"PASS: no errors, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
