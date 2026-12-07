/*!
 * 梅岩 LP — main.js
 * Small, dependency-free enhancements. The page works fully without JavaScript.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;

  /* ---------- Header: shadow after scrolling ---------- */
  function initHeader() {
    var header = document.querySelector('[data-header]');
    if (!header) return;
    var ticking = false;
    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { window.requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  /* ---------- Mobile drawer (native <dialog>) ---------- */
  function initDrawer() {
    var drawer = document.querySelector('[data-drawer]');
    var openBtn = document.querySelector('[data-drawer-open]');
    if (!drawer || !openBtn) return;
    var supportsModal = typeof drawer.showModal === 'function';

    function open() {
      if (supportsModal) drawer.showModal(); else drawer.setAttribute('open', '');
      openBtn.setAttribute('aria-expanded', 'true');
      root.classList.add('is-locked');
    }
    function close() {
      if (supportsModal) { if (drawer.open) drawer.close(); }
      else { drawer.removeAttribute('open'); onClosed(); }
    }
    function onClosed() {
      openBtn.setAttribute('aria-expanded', 'false');
      root.classList.remove('is-locked');
    }

    openBtn.setAttribute('aria-expanded', 'false');
    openBtn.addEventListener('click', open);
    drawer.addEventListener('close', onClosed);
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) close(); // click on the backdrop area
    });
    drawer.querySelectorAll('[data-drawer-close], [data-drawer-link]').forEach(function (el) {
      el.addEventListener('click', close);
    });
    window.matchMedia('(min-width: 961px)').addEventListener('change', function (e) {
      if (e.matches) close();
    });
  }

  /* ---------- Tabs (WAI-ARIA tabs pattern) ---------- */
  function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach(function (list) {
      var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));

      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      }

      list.addEventListener('click', function (e) {
        var tab = e.target.closest('[role="tab"]');
        if (tab) select(tab, false);
      });
      list.addEventListener('keydown', function (e) {
        var i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  }

  /* ---------- Hero product sample: type URL → research → draft ---------- */
  function initDemo() {
    var demo = document.querySelector('[data-demo]');
    if (!demo) return;
    var urlEl = demo.querySelector('[data-demo-url]');
    var status = demo.querySelector('[data-demo-status]');
    var progress = demo.querySelector('[data-demo-progress]');
    var runBtn = demo.querySelector('[data-demo-run]');
    var fullUrl = urlEl.textContent;
    var timers = [];

    var steps = [
      { at: 0, text: '相手のサイトを調べています', value: 10 },
      { at: 1100, text: '最近の動きと課題を読み取っています', value: 55 },
      { at: 2000, text: '文面の下書きを書いています', value: 85 }
    ];

    function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
    function clearTimers() { timers.forEach(window.clearTimeout); timers = []; }

    function finish() {
      clearTimers();
      urlEl.textContent = fullUrl;
      demo.setAttribute('data-state', 'done');
      status.textContent = '調べ終わりました';
      progress.setAttribute('aria-valuenow', '100');
      runBtn.disabled = false;
    }

    function run() {
      if (reducedMotion.matches) { finish(); return; }
      clearTimers();
      runBtn.disabled = true;
      // Restart CSS animations: leave the running state, force a reflow, then enter it again.
      demo.setAttribute('data-state', 'done');
      void demo.offsetWidth;
      demo.setAttribute('data-state', 'running');
      urlEl.textContent = '';

      var chars = Array.from(fullUrl);
      chars.forEach(function (_, i) {
        later(function () { urlEl.textContent = chars.slice(0, i + 1).join(''); }, 24 * i);
      });
      steps.forEach(function (s) {
        later(function () {
          status.textContent = s.text;
          progress.setAttribute('aria-valuenow', String(s.value));
        }, s.at);
      });
      later(finish, 2900);
    }

    runBtn.addEventListener('click', run);

    // Play once when the sample first comes into view.
    if (hasIO && !reducedMotion.matches) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { io.disconnect(); run(); }
      }, { threshold: 0.45 });
      io.observe(demo);
    }
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!hasIO || reducedMotion.matches) {
      items.forEach(function (el) { el.classList.remove('reveal'); });
      return;
    }

    function settle(el) {
      // After the entrance, drop the reveal classes so hover transitions work normally.
      el.classList.remove('reveal', 'is-inview');
      el.style.transitionDelay = '';
    }

    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (entry, i) {
        var el = entry.target;
        io.unobserve(el);
        el.style.transitionDelay = Math.min(i * 90, 360) + 'ms';
        el.classList.add('is-inview');
        var done = false;
        function end(ev) {
          if (done || (ev && ev.target !== el)) return;
          done = true;
          settle(el);
        }
        el.addEventListener('transitionend', end);
        window.setTimeout(end, 1600);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Mobile sticky CTA: hidden on the first view, final CTA and footer ---------- */
  function initStickyCta() {
    var bar = document.querySelector('[data-sticky-cta]');
    var hero = document.querySelector('[data-hero]');
    var finalCta = document.querySelector('[data-final-cta]');
    var footer = document.querySelector('.footer');
    if (!bar || !hero || !hasIO) return;

    var seen = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
      var anyVisible = [hero, finalCta, footer].some(function (el) { return el && seen.get(el); });
      bar.classList.toggle('is-visible', !anyVisible);
    });
    [hero, finalCta, footer].forEach(function (el) {
      if (el) { seen.set(el, el === hero); io.observe(el); }
    });
  }

  function init() {
    initHeader();
    initDrawer();
    initTabs();
    initDemo();
    initReveal();
    initStickyCta();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
