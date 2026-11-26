// ==UserScript==
// @name         Torn Loss Sell Helper
// @namespace    torn.loss.sell.helper
// @version      1.0.0
// @description  Attack page: one-tap Small First Aid Kit + page refresh buttons (TornPDA friendly)
// @match        https://www.torn.com/loader.php?sid=attack*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const SMALL_FAK_ID = 68; // Small First Aid Kit item ID
  const BAR_ID = 'lsh-bar';

  if (document.getElementById(BAR_ID)) return;

  // ---------- UI ----------
  const bar = document.createElement('div');
  bar.id = BAR_ID;
  bar.style.cssText = [
    'position:fixed', 'right:8px', 'bottom:90px', 'z-index:99999',
    'display:flex', 'flex-direction:column', 'gap:6px', 'align-items:flex-end'
  ].join(';');

  const btnCss = [
    'width:44px', 'height:44px', 'border-radius:50%', 'border:1px solid #444',
    'background:#222', 'color:#fff', 'font-size:20px', 'line-height:1',
    'opacity:.85', 'padding:0', 'cursor:pointer'
  ].join(';');

  const fakBtn = document.createElement('button');
  fakBtn.textContent = '🩹';
  fakBtn.title = 'Use Small First Aid Kit';
  fakBtn.style.cssText = btnCss;

  const refBtn = document.createElement('button');
  refBtn.textContent = '🔄';
  refBtn.title = 'Refresh';
  refBtn.style.cssText = btnCss;

  const toast = document.createElement('div');
  toast.style.cssText = [
    'max-width:220px', 'font-size:12px', 'padding:4px 8px', 'border-radius:6px',
    'background:#111', 'color:#ddd', 'display:none', 'text-align:right'
  ].join(';');

  bar.append(toast, fakBtn, refBtn);
  document.body.appendChild(bar);

  let toastTimer;
  function say(msg, ok) {
    toast.textContent = msg;
    toast.style.color = ok === false ? '#ff7b7b' : ok ? '#8ee08e' : '#ddd';
    toast.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.style.display = 'none'), 4000);
  }

  // ---------- Helpers ----------
  function getRFC() {
    if (typeof window.getRFC === 'function') {
      try { return window.getRFC(); } catch (e) { /* fall through */ }
    }
    const m = document.cookie.match(/(?:^|;\s*)rfc_v=([^;]+)/);
    return m ? m[1] : '';
  }

  function stripHtml(s) {
    const d = document.createElement('div');
    d.innerHTML = s;
    return (d.textContent || '').trim().replace(/\s+/g, ' ');
  }

  // ---------- Actions ----------
  let busy = false;
  async function useSmallFak() {
    if (busy) return;
    busy = true;
    fakBtn.style.opacity = '.4';
    try {
      const body = new URLSearchParams({
        step: 'useItem',
        confirm: '1',
        itemID: String(SMALL_FAK_ID),
        id: String(SMALL_FAK_ID),
        fac: '0'
      });
      const res = await fetch('https://www.torn.com/item.php?rfcv=' + getRFC(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body
      });
      const text = await res.text();
      let msg = text;
      try {
        const j = JSON.parse(text);
        msg = j.text || j.msg || j.message || text;
      } catch (e) { /* plain HTML response */ }
      msg = stripHtml(msg).slice(0, 140) || 'Done';
      const failed = /don'?t have|cannot|can't|unable|error|invalid/i.test(msg);
      say(msg, !failed);
    } catch (err) {
      say('Request failed: ' + err.message, false);
    } finally {
      busy = false;
      fakBtn.style.opacity = '.85';
    }
  }

  fakBtn.addEventListener('click', useSmallFak);
  refBtn.addEventListener('click', () => location.reload());
})();
