// ==UserScript==
// @name         Torn Loss Sell Helper
// @namespace    torn.loss.sell.helper
// @version      1.1.1
// @description  Attack page: one-tap Small First Aid Kit + page refresh buttons, plus a Pillow guard that warns and blocks Start Fight if your melee slot is not a Pillow (TornPDA friendly)
// @downloadURL  https://raw.githubusercontent.com/pandaucreator/tornpda-scripts-and-browser/main/torn-loss-sell-helper/torn-loss-sell-helper.user.js
// @updateURL    https://raw.githubusercontent.com/pandaucreator/tornpda-scripts-and-browser/main/torn-loss-sell-helper/torn-loss-sell-helper.user.js
// @match        https://www.torn.com/loader.php?sid=attack*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const SMALL_FAK_ID = 68;          // Small First Aid Kit item ID
  const REQUIRED_MELEE = /pillow/i; // change to e.g. /pillow|kitchen knife/i to allow more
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

  // ---------- Pillow guard ----------
  const warn = document.createElement('div');
  warn.id = 'lsh-warn';
  warn.textContent = '⚠ Melee is NOT a Pillow';
  warn.style.cssText = [
    'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:99998',
    'padding:6px 8px', 'text-align:center', 'font-weight:bold', 'font-size:14px',
    'background:#b00020', 'color:#fff', 'display:none', 'pointer-events:none'
  ].join(';');
  document.body.appendChild(warn);

  // Returns 'ok', 'wrong', or 'unknown' (slot not found / empty text -> never block)
  function meleeStatus() {
    const slot = document.querySelector('#weapon_melee, [id*="weapon_melee"], [class*="weapon_melee"]');
    if (!slot) return 'unknown';
    const bits = [slot.textContent || ''];
    slot.querySelectorAll('img, [title], [alt]').forEach((el) => {
      bits.push(el.getAttribute('alt') || '', el.getAttribute('title') || '');
    });
    const txt = bits.join(' ').trim();
    if (!txt) return 'unknown';
    return REQUIRED_MELEE.test(txt) ? 'ok' : 'wrong';
  }

  let status = 'unknown';
  function refreshStatus() {
    status = meleeStatus();
    warn.style.display = status === 'wrong' ? 'block' : 'none';
  }

  let debounce;
  new MutationObserver(() => {
    clearTimeout(debounce);
    debounce = setTimeout(refreshStatus, 150);
  }).observe(document.body, { childList: true, subtree: true, attributes: true });
  setInterval(refreshStatus, 1500);
  refreshStatus();

  // Block "Start fight" while melee is not a Pillow (confirm to override)
  let bypass = false;
  function onGuardClick(e) {
    if (bypass || status !== 'wrong') return;
    const t = e.target && e.target.closest
      ? e.target.closest('button, a, input[type="submit"], [role="button"], .torn-btn')
      : null;
    if (!t || bar.contains(t)) return;
    const label = (t.textContent || t.value || '').trim();
    if (!/start\s*fight/i.test(label)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (window.confirm('Your melee is not a Pillow. Start the fight anyway?')) {
      bypass = true;
      try { t.click(); } finally { bypass = false; }
    }
  }
  document.addEventListener('click', onGuardClick, true);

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
