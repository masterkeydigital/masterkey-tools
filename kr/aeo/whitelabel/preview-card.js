/* ============================================================================
   White-label PDF report preview card — interaction layer (vanilla JS, no deps)
   ----------------------------------------------------------------------------
   Usage:
     1) Include preview-card.css and this script (defer).
     2) Paste preview-card.html markup into the scan result screen.
     3) Optionally set window.WL_PDF_PREVIEW_CONFIG = { ... } before this script
        to override sample PDF paths, thumbnails, default language or email.

   Events (for analytics / demand validation):
     window.dispatchEvent(new CustomEvent('wl:event', { detail: { name, lang } }))
     event names: preview_open, inquiry_open, pdf_open, pdf_download,
                  inquiry_submit, copy_email, lang_change
   or provide a callback: WL_PDF_PREVIEW_CONFIG.onEvent = function (name, detail) {}
   ============================================================================ */
(function () {
  'use strict';

  var DEFAULTS = {
    defaultLang: 'en',
    inquiryEmail: 'hennaktww@gmail.com',
    // Where the sample PDFs and thumbnails are hosted once integrated into masterkey-tools:
    samples: {
      en: {
        pdf: '/masterkey-tools/kr/aeo/whitelabel/samples/sample-agency-report-en.pdf',
        pages: [
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-en-cover.png',
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-en-summary.png',
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-en-action-plan.png'
        ]
      },
      ko: {
        pdf: '/masterkey-tools/kr/aeo/whitelabel/samples/sample-agency-report-ko.pdf',
        pages: [
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-ko-cover.png',
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-ko-summary.png',
          '/masterkey-tools/kr/aeo/whitelabel/thumbs/thumb-ko-action-plan.png'
        ]
      }
    },
    onEvent: null
  };

  var I18N = {
    en: {
      eyebrow: 'For agencies · White-label report',
      title: 'Send clients a branded SEO audit PDF, generated from this scan.',
      desc: 'The audit you just ran becomes a 7–8 page A4 report under your own logo, colours and contact details — Korean and English, ready to hand over.',
      f1: 'Your logo, brand colours, contact block and disclaimer',
      f2: 'Score summary, share preview, prioritised P0/P1/P2 action plan',
      f3: 'Optional K-AEO Data (AI search visibility) and Anti-Leak Scanner appendix',
      ctaPreview: 'Preview a sample PDF',
      ctaInquiry: 'Get early access',
      fine: 'No sign-up needed to view the sample. The preview is a fixed demo report to test demand before checkout opens.',
      tier1: '15 reports per month',
      tier2: '50 reports per month + scheduled re-audits',
      priceNote: 'Early-access pricing. Checkout is not open yet — early access is by email.',
      modalTitle: 'White-label sample report',
      tabKo: '한국어 샘플',
      tabEn: 'English sample',
      capCover: 'Cover & brand',
      capSummary: 'Score summary',
      capAction: 'Action plan',
      openPdf: 'Open the sample PDF',
      downloadPdf: 'Download',
      stat: '8 pages · A4 · auto-generated',
      inquiryIntro: 'Interested in sending reports under your own brand? Leave your email and we will contact you when the agency plan opens.',
      labelEmail: 'Work email',
      labelAgency: 'Agency name (optional)',
      labelVolume: 'Reports per month (optional)',
      inquirySubmit: 'Request early access',
      copyEmail: 'Copy email address',
      inquiryFine: 'No payment now. Your email is used only to reply about the agency plan.',
      errEmail: 'Please enter a valid email address.',
      copied: 'Email address copied.',
      successTitle: 'Thanks — your request is ready to send.',
      successBody: 'We opened your mail app with a pre-filled message to {email}. If nothing opened, email us directly at {email}.',
      emailSubject: 'White-label SEO PDF — early access request',
      emailBody: 'Hi,\n\nI would like early access to the white-label SEO audit PDF report.\n\nEmail: {email}\nAgency: {agency}\nReports per month: {volume}\nLanguage: {lang}\n\nThanks.'
    },
    ko: {
      eyebrow: '에이전시용 · 화이트라벨 리포트',
      title: '이 스캔 결과를, 고객에게 보내는 브랜드 SEO 진단 PDF로.',
      desc: '방금 진행한 진단을 내 로고·컬러·연락처가 들어간 7~8쪽 A4 리포트로 자동 생성합니다. 한국어·영어 동시 지원.',
      f1: '내 로고, 브랜드 컬러, 담당자 연락처와 면책 문구',
      f2: '종합 점수 요약, 공유 미리보기, 우선순위 P0/P1/P2 액션 플랜',
      f3: '선택형 K-AEO Data(AI 검색 노출)·Anti-Leak Scanner 부록',
      ctaPreview: '샘플 PDF 미리보기',
      ctaInquiry: '사전 신청하기',
      fine: '샘플은 가입 없이 바로 볼 수 있습니다. 결제 오픈 전 수요 확인용 고정 데모 리포트입니다.',
      tier1: '월 15건 리포트',
      tier2: '월 50건 리포트 + 정기 재점검',
      priceNote: '사전 신청 기간 가격입니다. 아직 결제 전이며, 사전 신청은 이메일로 받습니다.',
      modalTitle: '화이트라벨 샘플 리포트',
      tabKo: '한국어 샘플',
      tabEn: 'English sample',
      capCover: '표지 · 브랜드 적용',
      capSummary: '종합 점수 요약',
      capAction: '우선순위 액션 플랜',
      openPdf: '샘플 PDF 열기',
      downloadPdf: '다운로드',
      stat: '8쪽 · A4 · 자동 생성',
      inquiryIntro: '내 브랜드로 리포트를 발송하는 데 관심이 있으신가요? 이메일을 남겨 주시면 에이전시 플랜이 열릴 때 연락드립니다.',
      labelEmail: '업무용 이메일',
      labelAgency: '에이전시명 (선택)',
      labelVolume: '월 발송 예정 건수 (선택)',
      inquirySubmit: '사전 신청하기',
      copyEmail: '이메일 주소 복사',
      inquiryFine: '지금 결제하지 않습니다. 이메일은 에이전시 플랜 회신 용도로만 사용합니다.',
      errEmail: '올바른 이메일 주소를 입력해 주세요.',
      copied: '이메일 주소를 복사했습니다.',
      successTitle: '감사합니다 — 보낼 내용을 준비했습니다.',
      successBody: '{email} 앞으로 메일 앱이 열렸습니다. 열리지 않았다면 {email} 로 직접 보내 주세요.',
      emailSubject: '화이트라벨 SEO PDF 사전 신청',
      emailBody: '안녕하세요,\n\n화이트라벨 SEO 진단 PDF 리포트 사전 신청입니다.\n\n이메일: {email}\n에이전시: {agency}\n월 발송 건수: {volume}\n언어: {lang}\n\n감사합니다.'
    }
  };

  var config = null;
  var lang = 'en';
  var lastFocus = null;
  var modal = null;
  var root = null;
  var activePanel = 'preview';

  function mergeConfig() {
    var user = (typeof window !== 'undefined' && window.WL_PDF_PREVIEW_CONFIG) || {};
    var out = {
      defaultLang: user.defaultLang || DEFAULTS.defaultLang,
      inquiryEmail: user.inquiryEmail || DEFAULTS.inquiryEmail,
      samples: { en: {}, ko: {} },
      onEvent: typeof user.onEvent === 'function' ? user.onEvent : null
    };
    ['en', 'ko'].forEach(function (l) {
      var u = (user.samples && user.samples[l]) || {};
      out.samples[l] = {
        pdf: u.pdf || DEFAULTS.samples[l].pdf,
        pages: u.pages || DEFAULTS.samples[l].pages
      };
    });
    return out;
  }

  function track(name, detail) {
    var payload = { name: name, lang: lang };
    if (detail) { Object.keys(detail).forEach(function (k) { payload[k] = detail[k]; }); }
    try {
      window.dispatchEvent(new CustomEvent('wl:event', { detail: payload }));
    } catch (e) { /* older browsers */ }
    if (config.onEvent) {
      try { config.onEvent(name, payload); } catch (e) { /* ignore */ }
    }
  }

  // Query document-wide: the card and the modal are siblings, not parent/child.
  function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function qs(sel) { return document.querySelector(sel); }

  function applyLang(next, silent) {
    if (!I18N[next]) { next = 'en'; }
    lang = next;
    var dict = I18N[lang];
    qsa('[data-wl-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-wl-i18n');
      if (dict[key]) { el.textContent = dict[key]; }
    });
    qsa('[data-wl-setlang]').forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-wl-setlang') === lang ? 'true' : 'false');
    });
    if (root) { root.setAttribute('data-wl-lang', lang); }

    var sample = config.samples[lang];
    var thumbs = qsa('[data-wl-thumb]');
    thumbs.forEach(function (img) {
      var which = img.getAttribute('data-wl-thumb');
      img.src = sample.pages[which === 'summary' ? 1 : 0];
    });
    var gallery = qsa('[data-wl-gallery]');
    gallery.forEach(function (img) {
      var which = img.getAttribute('data-wl-gallery');
      var idx = which === 'cover' ? 0 : (which === 'summary' ? 1 : 2);
      if (sample.pages[idx]) { img.src = sample.pages[idx]; }
    });
    qsa('[data-wl-pdf-link]').forEach(function (a) { a.href = sample.pdf; });
    if (modal) {
      var titleEl = modal.querySelector('#wlModalTitle');
      if (titleEl) { titleEl.textContent = dict.modalTitle; }
      var closeBtn = modal.querySelector('.wl-close');
      if (closeBtn) { closeBtn.setAttribute('aria-label', lang === 'ko' ? '닫기' : 'Close'); }
    }
    if (!silent) { track('lang_change'); }
  }

  function setPanel(panel) {
    activePanel = panel;
    qsa('[data-wl-panel]').forEach(function (el) {
      el.hidden = el.getAttribute('data-wl-panel') !== panel;
    });
    if (panel === 'inquiry') {
      var input = modal.querySelector('input[name="email"]');
      if (input) { window.setTimeout(function () { input.focus(); }, 30); }
    }
  }

  function focusable() {
    if (!modal) { return []; }
    return Array.prototype.slice.call(modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(function (el) { return el.offsetParent !== null; });
  }

  function openModal(panel) {
    if (!modal) { return; }
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    setPanel(panel || 'preview');
    track(panel === 'inquiry' ? 'inquiry_open' : 'preview_open');
    var closeBtn = modal.querySelector('.wl-close');
    if (closeBtn) { closeBtn.focus(); }
  }

  function closeModal() {
    if (!modal) { return; }
    modal.hidden = true;
    document.documentElement.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') { lastFocus.focus(); }
  }

  function onKeydown(e) {
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'Tab') {
      var els = focusable();
      if (!els.length) { return; }
      var first = els[0];
      var last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (err) { reject(err); }
    });
  }

  function showError(msg) {
    var el = modal.querySelector('[data-wl-form-error]');
    if (!el) { return; }
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function handleSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var dict = I18N[lang];
    var email = (form.elements.email.value || '').trim();
    var agency = (form.elements.agency.value || '').trim().slice(0, 80);
    var volume = form.elements.volume.value || '-';
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
    if (!valid) {
      showError(dict.errEmail);
      form.elements.email.focus();
      return;
    }
    showError('');
    var body = dict.emailBody
      .replace(/\{email\}/g, email)
      .replace(/\{agency\}/g, agency || '-')
      .replace(/\{volume\}/g, volume)
      .replace(/\{lang\}/g, lang === 'ko' ? '한국어' : 'English');
    var href = 'mailto:' + config.inquiryEmail +
      '?subject=' + encodeURIComponent(dict.emailSubject) +
      '&body=' + encodeURIComponent(body);
    track('inquiry_submit', { volume: volume });

    var success = modal.querySelector('[data-wl-success]');
    if (success) {
      success.innerHTML = '';
      var b = document.createElement('b');
      b.textContent = dict.successTitle;
      var p = document.createElement('div');
      p.textContent = dict.successBody.replace(/\{email\}/g, config.inquiryEmail);
      var a = document.createElement('a');
      a.href = href;
      a.textContent = dict.emailSubject;
      p.appendChild(document.createElement('br'));
      p.appendChild(a);
      success.appendChild(b);
      success.appendChild(p);
      success.hidden = false;
      form.hidden = true;
    }
    try {
      var link = document.createElement('a');
      link.href = href;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) { /* mail client missing: the success box still shows the address */ }
  }

  function bind() {
    root = qs('[data-wl-snippet]');
    modal = document.getElementById('wlModal');
    if (!root || !modal) { return; }

    root.addEventListener('click', function (e) {
      var openBtn = e.target.closest('[data-wl-open]');
      if (openBtn) { openModal(openBtn.getAttribute('data-wl-open')); return; }
      var langBtn = e.target.closest('[data-wl-setlang]');
      if (langBtn) { applyLang(langBtn.getAttribute('data-wl-setlang')); }
    });

    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-wl-close]')) { closeModal(); return; }
      var langBtn = e.target.closest('[data-wl-setlang]');
      if (langBtn) { applyLang(langBtn.getAttribute('data-wl-setlang')); return; }
      var pdfLink = e.target.closest('[data-wl-pdf-link]');
      if (pdfLink) {
        track(pdfLink.getAttribute('data-wl-pdf-link') === 'download' ? 'pdf_download' : 'pdf_open');
        return;
      }
      var copyBtn = e.target.closest('[data-wl-copy-email]');
      if (copyBtn) {
        copyText(config.inquiryEmail).then(function () {
          var original = copyBtn.textContent;
          copyBtn.textContent = I18N[lang].copied;
          track('copy_email');
          window.setTimeout(function () { copyBtn.textContent = original || I18N[lang].copyEmail; }, 1800);
        }).catch(function () {});
      }
    });

    var form = modal.querySelector('[data-wl-form]');
    if (form) { form.addEventListener('submit', handleSubmit); }
    document.addEventListener('keydown', onKeydown);

    applyLang((config.defaultLang === 'ko') ? 'ko' : 'en', true);
  }

  function init() {
    config = mergeConfig();
    bind();
  }

  window.WLPdfPreview = {
    init: init,
    open: function (panel) { if (!config) { init(); } openModal(panel || 'preview'); },
    close: closeModal,
    setLang: function (l) { if (!config) { init(); } applyLang(l); },
    getConfig: function () { return config || (config = mergeConfig()); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
