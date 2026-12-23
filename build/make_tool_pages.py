#!/usr/bin/env python3
"""tools/{slug}/index.html — English dedicated pages, one per calculator.

The hub index.html keeps the nine tab panels as the single source of truth.
This script copies one panel into its own page and writes a page title,
description, canonical and JSON-LD for it, the same way kr/build/make_pages.py
builds the Korean /kr/*/ pages from the Korean hub.

Usage:
    python3 build/make_tool_pages.py            # generate
    python3 build/make_tool_pages.py --check    # verify the saved pages are current
"""
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
HUB = ROOT / "index.html"
SITE = "https://masterkeydigital.github.io/masterkey-tools/"
CSS_VERSION = "20261223a"
JS_VERSION = "20261221d"

PLACEHOLDER_PANEL_LINK = re.compile(r'[ \t]*<p class="panel-link">.*?</p>\n?', re.S)

# key, slug = TAB_SLUGS in assets/app.js; the order matches the tab order.
TOOLS = [
    {
        "key": "subs",
        "slug": "subscriptions",
        "crumb": "Subscriptions",
        "title": "Subscription Cost Calculator — Yearly & 5-Year Leak | MasterKey Digital",
        "desc": "Tick the subscriptions you pay for and see the yearly and five-year cost, the five biggest leaks and what trimming 20% would save. Free, no signup.",
        "keywords": "subscription cost calculator, subscription tracker, yearly subscription cost, subscription leak, cancel subscriptions, streaming cost calculator, five year subscription cost, trim subscriptions",
        "eyebrow": "Subscriptions · Annual cost · Five-year leak",
        "h1": "See what your subscriptions <em>really cost</em> in a year and in five.",
        "lede": "Fifteen common services start on the list — add your own and change any price to what you actually pay. Every monthly price becomes a yearly figure, a five-year figure at the return you choose, and the saving from cutting 20% of the list.",
        "features": [0, 1, 2],
        "card_desc": "Tick what you pay for and see the yearly bill, the five biggest leaks and what cutting 20% saves.",
        "card_go": "Subscription leak calculator →",
        "panel_link": "Subscription leak calculator — full page →",
    },
    {
        "key": "free",
        "slug": "freelance-rate",
        "crumb": "Freelance rate",
        "title": "Freelance Hourly Rate & Tax Reserve Calculator | MasterKey Digital",
        "desc": "Start from the take-home pay you need, count only billable hours, and get your hourly floor, the revenue target and the monthly tax to set aside.",
        "keywords": "freelance hourly rate calculator, freelance tax reserve, hourly rate calculator, freelance income, billable hours, take-home pay calculator, self-employment tax",
        "eyebrow": "Freelance rate · Billable hours · Tax reserve",
        "h1": "Work out what your hour <em>has to cost</em> before tax takes its share.",
        "lede": "Start from the take-home pay you want to keep and work backwards. Expenses come out of revenue first, then tax on what is left, so you get the hourly floor, the annual revenue target and the monthly amount to move to a tax account.",
        "features": [3, 4],
        "card_desc": "Start from the take-home pay you need and get the hourly floor, revenue target and monthly tax to set aside.",
        "card_go": "Freelance rate calculator →",
        "panel_link": "Freelance rate &amp; tax calculator — full page →",
    },
    {
        "key": "fund",
        "slug": "emergency-fund",
        "crumb": "Emergency fund & debt",
        "title": "Emergency Fund & Debt Payoff Calculator (2027) | MasterKey Digital",
        "desc": "Size an emergency fund from essential monthly costs, see the month it fills from January 2027, and see what paying high-interest debt first saves.",
        "keywords": "emergency fund calculator, debt payoff calculator, how big should my emergency fund be, high interest debt, savings goal calculator, months of cover",
        "eyebrow": "Emergency fund · Debt payoff · 2027 plan",
        "h1": "Size your safety net, then see <em>which order</em> fills it faster.",
        "lede": "Enter your essential monthly costs and the months of cover you want. The page shows the fund target, the month it is full starting January 2027, and a side-by-side comparison of filling the fund first or clearing a high-interest debt first.",
        "features": [5, 6, 7],
        "card_desc": "Size the safety net in months of essentials, see the month it fills, and what clearing high-interest debt first saves.",
        "card_go": "Emergency fund calculator →",
        "panel_link": "Emergency fund &amp; debt payoff calculator — full page →",
    },
    {
        "key": "seller",
        "slug": "seller-margin",
        "crumb": "Seller margin",
        "title": "Seller Margin & Marketplace Fee Calculator | MasterKey Digital",
        "desc": "Pick Etsy, Gumroad, Payhip or Shopify fees and see fees, payout, net profit, effective fee rate, and the list price that hits your target margin.",
        "keywords": "seller margin calculator, marketplace fee calculator, Etsy fee calculator, Gumroad fee, Payhip fee, Shopify fee, profit margin reverse calculator, pricing calculator",
        "eyebrow": "Seller margin · Marketplace fees · Target price",
        "h1": "See what each sale <em>really leaves</em> — or the price that hits your margin.",
        "lede": "Pick where you sell and the page takes platform fees, ad spend and the discount you run off the selling price. Read the payout, the net profit and the effective fee rate, or switch to profit mode and work backwards to the list price for your target margin.",
        "features": [8, 9, 10],
        "card_desc": "Etsy, Gumroad, Payhip, Shopify or custom fees — fees, payout, net profit and the list price for a target margin.",
        "card_go": "Seller margin calculator →",
        "panel_link": "Seller margin &amp; fee calculator — full page →",
    },
    {
        "key": "svg",
        "slug": "svg-colorizer",
        "crumb": "SVG icon colorizer",
        "title": "Free SVG Icon Colorizer & Previewer (24 Icons) | MasterKey Digital",
        "desc": "Recolour 24 sample SVG icons, set stroke width and size, then copy the SVG code or download the .svg file. No design app, no account, nothing stored.",
        "keywords": "svg icon colorizer, svg previewer, recolor svg, free svg icons, icon stroke width, copy svg code, download svg, minimalist icons",
        "eyebrow": "SVG icons · Colour · Stroke & size",
        "h1": "Recolour 24 icons and <em>take the code</em> with you.",
        "lede": "24 sample icons from the 300-icon MasterKey Digital set across ten categories. Pick a colour or one of eight UI themes, set the stroke width and size, then click any icon to copy its SVG code or download the .svg file. Each one is a 24×24 vector with round caps and no external dependencies.",
        "features": [24, 25],
        "card_desc": "Recolour 24 sample icons, set stroke width and size, then copy the SVG code or download the .svg.",
        "card_go": "SVG icon colorizer →",
        "panel_link": "SVG icon colorizer — full page →",
    },
    {
        "key": "airbnb",
        "slug": "airbnb-profit",
        "crumb": "Rental profit",
        "title": "Airbnb & Short-Term Rental Profit Calculator | MasterKey Digital",
        "desc": "Turn nightly rate, occupancy and costs into monthly net profit, profit per booked night, and the occupancy you need just to break even.",
        "keywords": "airbnb calculator, airbnb profit calculator, short term rental calculator, rental income calculator, break even occupancy, STR profit, airbnb host",
        "eyebrow": "Rental profit · Occupancy · Break-even",
        "h1": "A booked calendar is <em>not</em> the same as a profitable month.",
        "lede": "Enter the nightly rate, how often the place actually sells and what it costs to run — platform fee, cleaning, mortgage, utilities. The page returns gross revenue, net profit, profit per booked night and the occupancy below which the place loses money.",
        "features": [11, 12],
        "card_desc": "Nightly rate, occupancy and running costs to net profit — and the occupancy you need just to break even.",
        "card_go": "Rental profit calculator →",
        "panel_link": "Rental profit calculator — full page →",
    },
    {
        "key": "estate",
        "slug": "estate-distribution",
        "crumb": "Estate split",
        "title": "Estate & Probate Distribution Estimator | MasterKey Digital",
        "desc": "Enter probate assets, debts, administration costs, prior advances and each heir's share to see the distributable residue and every beneficiary's payout.",
        "keywords": "estate distribution calculator, probate calculator, estate settlement, inheritance calculator, residue calculation, beneficiary payout, estate split",
        "eyebrow": "Estate split · Probate · Beneficiaries",
        "h1": "What is left of an estate — and <em>who gets what</em>.",
        "lede": "Enter the probate assets, the debts, claims and administration costs, anything already advanced to the beneficiaries, and each heir's share. The page returns the distributable residue and the dollar amount owed to each of up to four beneficiaries, and warns when the shares do not total 100%.",
        "features": [13, 14, 15, 16],
        "card_desc": "Probate assets, debts, admin costs and prior advances in; the distributable residue and each heir's share out.",
        "card_go": "Estate distribution estimator →",
        "panel_link": "Estate distribution estimator — full page →",
    },
    {
        "key": "contractor",
        "slug": "contractor-bid",
        "crumb": "Contractor bid",
        "title": "Contractor Bid & Job Margin Calculator | MasterKey Digital",
        "desc": "Enter hours, burdened labor, materials, subs, contingency and overhead to get total cost, the recommended bid for your target margin, and a verdict.",
        "keywords": "contractor bid calculator, job costing calculator, contractor margin, construction bid calculator, handyman estimate, overhead and contingency, burdened labor rate",
        "eyebrow": "Contractor bid · Job costing · Margin",
        "h1": "Price the job <em>before</em> you swing a hammer.",
        "lede": "Enter the hours, your burdened labor cost, materials, subs and other costs, then add contingency and overhead. The page returns total cost, the recommended bid at your target margin rounded up to the next $5, and how the bid you plan to send compares — Strong, On target, Below target or Loss.",
        "features": [17, 18, 19],
        "card_desc": "Hours, burdened labor, materials, subs, contingency and overhead in; total cost, recommended bid and a margin verdict out.",
        "card_go": "Contractor bid calculator →",
        "panel_link": "Contractor bid calculator — full page →",
    },
    {
        "key": "saas",
        "slug": "saas-runway",
        "crumb": "SaaS MRR & runway",
        "title": "SaaS MRR, Churn & Cash Runway Calculator | MasterKey Digital",
        "desc": "Enter customers, ARPU, churn, margin, CAC and cash to see MRR movement, LTV:CAC, CAC payback, net monthly burn and the months of runway left.",
        "keywords": "saas mrr calculator, runway calculator, saas cash runway, CAC payback, LTV CAC ratio, MRR churn, SaaS financial model, net burn",
        "eyebrow": "SaaS MRR · Churn · Runway",
        "h1": "See what one month of growth does to <em>the bank</em>.",
        "lede": "Enter your customers, ARPU, new customers and churn, then add gross margin, CAC, monthly operating costs and the cash in the bank. The page returns MRR movement, LTV, LTV:CAC, CAC payback, net monthly burn and how many months of runway are left.",
        "features": [20, 21, 22, 23],
        "card_desc": "Customers, ARPU, churn and cash in; MRR movement, LTV:CAC, CAC payback, net burn and runway out.",
        "card_go": "SaaS runway calculator →",
        "panel_link": "SaaS MRR &amp; runway calculator — full page →",
    },
]


def slice_block(html_text, start_marker, tag):
    """Return the block from start_marker to its matching closing tag."""
    start = html_text.index(start_marker)
    open_tag = re.match(r"<" + tag + r"\b", html_text[start:])
    if not open_tag:
        raise SystemExit("not a <%s> at %r" % (tag, start_marker))
    depth = 0
    for token in re.finditer(r"<(/?)" + tag + r"\b", html_text[start:]):
        depth += -1 if token.group(1) else 1
        if depth == 0:
            end = start + token.end()
            close = html_text.index(">", end) + 1
            return html_text[start:close]
    raise SystemExit("no closing </%s> for %r" % (tag, start_marker))


def panel_inner(html_text, key):
    """Inner HTML of #panel-{key}, without the hub's 'full page' link."""
    start_marker = '<section class="panel" id="panel-' + key + '"'
    block = slice_block(html_text, start_marker, "section")
    open_end = block.index(">") + 1
    inner = block[open_end:block.rindex("</section>")]
    return PLACEHOLDER_PANEL_LINK.sub("", inner).strip("\n")


def panel_title(html_text, key):
    start_marker = '<section class="panel" id="panel-' + key + '"'
    block = slice_block(html_text, start_marker, "section")
    match = re.search(r"<h2>(.*?)</h2>", block, re.S)
    if not match:
        raise SystemExit("no <h2> in panel-" + key)
    return html.unescape(re.sub(r"<[^>]+>", "", match.group(1))).strip()


def hero_steps(html_text, position):
    """The three steps of the guide card that matches this tool, in the same order."""
    cards = re.findall(r'<article class="guide-card">(.*?)</article>', html_text, re.S)
    if len(cards) != len(TOOLS):
        raise SystemExit("expected %d guide cards, found %d" % (len(TOOLS), len(cards)))
    items = re.findall(r"<li>(.*?)</li>", cards[position], re.S)
    if len(items) != 3:
        raise SystemExit("guide card %d should carry three steps" % (position + 1))
    return [re.sub(r"\s+", " ", item).strip() for item in items]


def root_features(html_text):
    for match in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html_text, re.S):
        data = json.loads(match.group(1))
        if data.get("@type") == "WebApplication":
            return data.get("featureList", [])
    raise SystemExit("no WebApplication JSON-LD in index.html")


def rewrite_relative(fragment):
    """Point relative URLs at the repository root for a page two folders deep."""
    fragment = fragment.replace('href="./"', 'href="../../"')
    fragment = fragment.replace('href="assets/', 'href="../../assets/')
    fragment = fragment.replace('src="assets/', 'src="../../assets/')
    fragment = fragment.replace('href="kr/"', 'href="../../kr/"')
    fragment = fragment.replace('href="terms/"', 'href="../../terms/"')
    fragment = fragment.replace('href="privacy/"', 'href="../../privacy/"')
    return fragment


def header_html(hub_html):
    block = slice_block(hub_html, '<header class="site-header">', "header")
    block = rewrite_relative(block)
    block = block.replace('href="#guides"', 'href="../../#guides"')
    block = block.replace('href="#recommended"', 'href="../../#recommended"')
    block = block.replace(
        '<nav class="header-nav" aria-label="Page">',
        '<nav class="header-nav" aria-label="Page">\n      <a href="../../#calculators">All 9 tools</a>',
    )
    return block


def launch_bar_html(hub_html):
    return slice_block(hub_html, '<div class="launch-bar" id="launch-bar"', "div")


def footer_html(hub_html):
    return rewrite_relative(slice_block(hub_html, '<footer class="site-footer">', "footer"))


def privacy_note(hub_html):
    return slice_block(hub_html, '<p class="privacy-note">', "p")


def calc_index_html(prefix, current_slug=None, head_link='<a href="#tool">Calculate on this screen</a>'):
    """The nine-card index. prefix is '' on the hub and '../' on a tool page."""
    cards = []
    for number, tool in enumerate(TOOLS, 1):
        current = ' aria-current="page"' if tool["slug"] == current_slug else ""
        cards.append(
            '        <a class="calc-card" href="%s%s/"%s>\n'
            '          <span class="n">%02d</span>\n'
            "          <strong>%s</strong>\n"
            '          <span class="desc">%s</span>\n'
            '          <span class="go">%s</span>\n'
            "        </a>" % (
                prefix,
                tool["slug"],
                current,
                number,
                html.escape(tool["crumb"], quote=False)
                .replace("&amp;", "&amp;"),
                html.escape(tool["card_desc"], quote=False),
                html.escape(tool["card_go"], quote=False),
            )
        )
    return (
        '  <section class="calc-index" id="calculators" aria-labelledby="calc-index-title">\n'
        '    <div class="container">\n'
        '      <div class="calc-index-head">\n'
        '        <h2 id="calc-index-title">All nine free calculators — dedicated pages</h2>\n'
        "        %s\n"
        "      </div>\n"
        '      <div class="calc-index-grid">\n'
        "%s\n"
        "      </div>\n"
        "    </div>\n"
        "  </section>\n" % (head_link, "\n".join(cards))
    )


def render(tool, position, hub_html, hub_features):
    key = tool["key"]
    slug = tool["slug"]
    url = SITE + "tools/" + slug + "/"
    title = panel_title(hub_html, key)
    heading = html.escape(title, quote=False)

    schema = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": title,
        "url": url,
        "description": tool["desc"],
        "applicationCategory": "FinanceApplication",
        "applicationSubCategory": "Calculator",
        "operatingSystem": "Any modern web browser",
        "browserRequirements": "Requires JavaScript",
        "isAccessibleForFree": True,
        "inLanguage": "en",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        "featureList": [hub_features[i] for i in tool["features"]],
        "publisher": {
            "@type": "Organization",
            "name": "MasterKey Digital",
            "url": "https://hennak6.gumroad.com",
        },
    }

    steps = hero_steps(hub_html, position)
    steps_html = "\n".join(
        '          <li><span class="n">%02d</span><span>%s</span></li>' % (n, step)
        for n, step in enumerate(steps, 1)
    )

    head = (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        "\n"
        "<title>%s</title>\n"
        '<meta name="description" content="%s">\n'
        '<meta name="keywords" content="%s">\n'
        '<meta name="author" content="MasterKey Digital">\n'
        '<meta name="robots" content="index, follow, max-image-preview:large">\n'
        '<meta name="google-site-verification" content="ZY3klOwobrgqCTs2_tSm1zhFT9TwzAeOgo0yMdGoRaY" />\n'
        '<meta name="theme-color" content="#f5f1e6">\n'
        "\n"
        '<link rel="canonical" href="%s">\n'
        '<link rel="alternate" hreflang="en" href="%s">\n'
        '<link rel="alternate" hreflang="x-default" href="%s">\n'
        "\n"
        '<meta property="og:type" content="website">\n'
        '<meta property="og:site_name" content="MasterKey Digital">\n'
        '<meta property="og:locale" content="en_US">\n'
        '<meta property="og:url" content="%s">\n'
        '<meta property="og:title" content="%s">\n'
        '<meta property="og:description" content="%s">\n'
        '<meta property="og:image" content="%sassets/og-image.png">\n'
        '<meta property="og:image:width" content="1200">\n'
        '<meta property="og:image:height" content="630">\n'
        '<meta property="og:image:alt" content="%s — MasterKey Digital free calculator.">\n'
        "\n"
        '<meta name="twitter:card" content="summary_large_image">\n'
        '<meta name="twitter:title" content="%s">\n'
        '<meta name="twitter:description" content="%s">\n'
        '<meta name="twitter:image" content="%sassets/og-image.png">\n'
        "\n"
        '<link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">\n'
        '<link rel="apple-touch-icon" href="../../assets/apple-touch-icon.png">\n'
        "\n"
        '<link rel="preload" href="../../assets/fonts/playfair-600.woff2" as="font" type="font/woff2" crossorigin>\n'
        '<link rel="preload" href="../../assets/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>\n'
        '<link rel="stylesheet" href="../../assets/style.css?v=%s">\n'
        "\n"
        '<script type="application/ld+json">\n'
        "%s\n"
        "</script>\n"
        "</head>"
    ) % (
        tool["title"],
        tool["desc"],
        tool["keywords"],
        url, url, url,
        url,
        heading,
        html.escape(tool["desc"], quote=True),
        SITE,
        heading,
        heading,
        html.escape(tool["desc"], quote=True),
        SITE,
        CSS_VERSION,
        json.dumps(schema, ensure_ascii=False, indent=2),
    )

    body = (
        "<body>\n"
        '<a class="skip-link" href="#tool">Skip to the calculator</a>\n'
        "\n"
        "%s\n"
        "\n"
        "%s\n"
        "\n"
        '<nav class="crumbs" aria-label="Breadcrumb">\n'
        '  <div class="container">\n'
        "    <ol>\n"
        '      <li><a href="../../">MasterKey Digital</a></li>\n'
        '      <li><a href="../../#calculators">Free tools</a></li>\n'
        '      <li><span aria-current="page">%s</span></li>\n'
        "    </ol>\n"
        "  </div>\n"
        "</nav>\n"
        "\n"
        "<main>\n"
        '  <section class="hero">\n'
        '    <div class="container hero-grid">\n'
        "      <div>\n"
        '        <p class="eyebrow">%s</p>\n'
        "        <h1>%s</h1>\n"
        '        <p class="lede">%s</p>\n'
        "      </div>\n"
        '      <div class="hero-side">\n'
        '        <ol class="hero-steps">\n'
        "%s\n"
        "        </ol>\n"
        "        %s\n"
        "      </div>\n"
        "    </div>\n"
        "  </section>\n"
        "\n"
        '  <section class="tool" id="tool">\n'
        '    <div class="container">\n'
        '      <section class="panel panel-standalone" id="panel-%s" aria-label="%s">\n'
        "%s\n"
        "      </section>\n"
        "    </div>\n"
        "  </section>\n"
        "\n"
        "%s"
        "</main>\n"
        "\n"
        "%s\n"
        "\n"
        '<script src="../../assets/app.js?v=%s" defer></script>\n'
        "</body>\n"
        "</html>\n"
    ) % (
        header_html(hub_html),
        launch_bar_html(hub_html),
        html.escape(tool["crumb"], quote=False),
        html.escape(tool["eyebrow"], quote=False),
        tool["h1"],
        tool["lede"],
        steps_html,
        privacy_note(hub_html),
        key,
        html.escape(title, quote=True),
        panel_inner(hub_html, key),
        calc_index_html(
            "../",
            current_slug=slug,
            head_link='<a href="../../">All nine on one screen</a>',
        ),
        footer_html(hub_html),
        JS_VERSION,
    )

    return head + "\n" + body


def main():
    hub_html = HUB.read_text(encoding="utf-8")
    hub_features = root_features(hub_html)
    check_only = "--check" in sys.argv[1:]
    stale = []

    for position, tool in enumerate(TOOLS):
        out = ROOT / "tools" / tool["slug"] / "index.html"
        page = render(tool, position, hub_html, hub_features)
        if check_only:
            current = out.read_text(encoding="utf-8") if out.exists() else None
            if current != page:
                stale.append(tool["slug"])
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page, encoding="utf-8")
        print("saved", out.relative_to(ROOT), len(page), "bytes")

    if check_only:
        if stale:
            print("오래된 페이지:", ", ".join(stale))
            return 1
        print("생성 페이지가 모두 최신입니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
