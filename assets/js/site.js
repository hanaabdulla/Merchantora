/* Merchantora — shared site behaviour. No dependencies. Loaded with `defer`. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROOT = document.body.dataset.root || '';
  const EMAIL = 'info@merchantora.in';
  const WA = '919656275128';

  /* ---------- scroll-driven work, batched into one rAF ---------- */
  const scrollFns = [];
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; scrollFns.forEach(fn => fn()); });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });

  /* ---------- navigation ---------- */
  const nav = $('.nav');
  if (nav) {
    let lastY = scrollY;
    scrollFns.push(() => {
      const y = scrollY;
      nav.classList.toggle('is-scrolled', y > 40);
      // hide on scroll down, reveal on scroll up (never while the menu is open)
      if (!root.classList.contains('menu-open')) nav.classList.toggle('is-hidden', y > 500 && y > lastY + 4);
      if (y < lastY - 4 || y < 500) nav.classList.remove('is-hidden');
      lastY = y;
    });
    const burger = $('.burger');
    const menu = $('#menu');
    const setMenu = open => {
      root.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.toggleAttribute('inert', !open);
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) setTimeout(() => $('a', menu)?.focus(), 350);
    };
    if (burger && menu) {
      menu.setAttribute('inert', '');
      burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
      addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
      $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
      matchMedia('(min-width: 1121px)').addEventListener('change', e => e.matches && setMenu(false));
    }
  }

  /* ---------- split headings into words for staggered reveal ---------- */
  $$('[data-split]').forEach(el => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement('span'); w.className = 'w';
            const s = document.createElement('span'); s.textContent = part; s.style.setProperty('--i', i++);
            w.append(s); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    el.classList.add('split-words');
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  });

  /* ---------- reveal on scroll ---------- */
  const revealEls = $$('.rv, .rv-img, .split-words, .steps, [data-bars]');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      $$('.bars b', e.target).forEach(b => { b.style.width = b.dataset.w + '%'; });
      io.unobserve(e.target);
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => { el.classList.add('in'); $$('.bars b', el).forEach(b => { b.style.width = b.dataset.w + '%'; }); });
  }

  /* ---------- parallax (subtle; transforms only) ---------- */
  if (!reduced) {
    const items = $$('[data-parallax]');
    if (items.length) {
      scrollFns.push(() => {
        const vh = innerHeight;
        items.forEach(el => {
          const r = el.parentElement.getBoundingClientRect();
          if (r.bottom < -100 || r.top > vh + 100) return;
          const p = (r.top + r.height / 2 - vh / 2) / vh; // -1..1 around centre
          el.style.transform = `translate3d(0, ${(p * parseFloat(el.dataset.parallax) * 100).toFixed(1)}px, 0)`;
        });
      });
    }
  }

  /* ---------- quality accordion (one open at a time) ---------- */
  $$('.qtabs').forEach(group => {
    const btns = $$('.qtab button', group);
    btns.forEach(b => b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') === 'true';
      btns.forEach(x => x.setAttribute('aria-expanded', 'false'));
      b.setAttribute('aria-expanded', String(!open));
    }));
  });

  /* ---------- product filtering ---------- */
  const grid = $('[data-filter-grid]');
  if (grid) {
    const cards = $$('.pcard', grid);
    const chips = $$('[data-filter]');
    const search = $('#product-search');
    const count = $('[data-results]');
    const empty = $('[data-empty]');
    const params = new URLSearchParams(location.search);
    const state = { category: params.get('category') || 'all', q: '' };
    const apply = (push) => {
      const q = state.q.trim().toLowerCase();
      let n = 0;
      cards.forEach(c => {
        const okCat = state.category === 'all' || c.dataset.category === state.category || (c.dataset.regions || '').split('|').includes(state.category);
        const okQ = !q || c.dataset.search.includes(q);
        const show = okCat && okQ;
        c.hidden = !show;
        if (show) n++;
      });
      chips.forEach(ch => ch.setAttribute('aria-pressed', String(ch.dataset.filter === state.category)));
      const fam = $('[data-family]'); if (fam && [...fam.options].some(o => o.value === state.category)) fam.value = state.category;
      if (count) count.textContent = `Showing ${n} of ${cards.length} products`;
      if (empty) empty.classList.toggle('show', n === 0);
      if (push && grid.hasAttribute('data-sync-url')) {
        const u = new URL(location.href);
        state.category === 'all' ? u.searchParams.delete('category') : u.searchParams.set('category', state.category);
        history.replaceState(null, '', u);
      }
    };
    chips.forEach(ch => ch.addEventListener('click', () => { state.category = ch.dataset.filter; apply(true); }));
    search?.addEventListener('input', () => { state.q = search.value; apply(false); });
    $('[data-reset]')?.addEventListener('click', () => { state.category = 'all'; state.q = ''; if (search) search.value = ''; apply(true); });
    if (!chips.some(c => c.dataset.filter === state.category)) state.category = 'all';
    apply(false);
    // A to Z: go straight to a spice, showing the whole range first if a filter hides it
    $$('[data-az]').forEach(l => l.addEventListener('click', e => {
      const card = document.getElementById(l.hash.slice(1)); if (!card) return; e.preventDefault();
      if (card.hidden) { state.category = 'all'; state.q = ''; if (search) search.value = ''; apply(true); }
      card.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      card.focus({ preventScroll: true });
      card.classList.toggle('is-flash', false); void card.offsetWidth; card.classList.toggle('is-flash', true);
      history.replaceState(null, '', l.hash);
    }));
    // phones: the same two choices as menus
    $('[data-family]')?.addEventListener('change', e => { state.category = e.target.value; apply(true); });
    $('[data-jump]')?.addEventListener('change', e => { const l = $(`[data-az][href="${e.target.value}"]`); e.target.value = ''; l?.click(); });
  }

  /* ---------- enquiry list (localStorage) ---------- */
  const KEY = 'merchantora:enquiry';
  const readList = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const writeList = l => { try { localStorage.setItem(KEY, JSON.stringify([...new Set(l)])); } catch { /* storage unavailable */ } renderCount(); };
  const renderCount = () => {
    const n = readList().length;
    $$('[data-enq-count]').forEach(el => { el.textContent = n || ''; el.dataset.n = n; });
  };
  renderCount();
  $$('.toggle-enq').forEach(btn => {
    const slug = btn.dataset.slug;
    const label = $('span', btn);
    const sync = () => {
      const on = readList().includes(slug);
      btn.setAttribute('aria-pressed', String(on));
      if (label) label.textContent = on ? 'Added to enquiry' : 'Add to enquiry list';
    };
    btn.addEventListener('click', () => {
      const l = readList();
      writeList(l.includes(slug) ? l.filter(s => s !== slug) : [...l, slug]);
      sync();
    });
    sync();
  });

  /* ---------- enquiry form: validation + compose email / WhatsApp ---------- */
  const form = $('#enquiry-form');
  if (form) {
    const status = $('.form__status', form);
    const params = new URLSearchParams(location.search);
    const preselect = new Set([...readList(), ...(params.get('product') ? [params.get('product')] : [])]);
    $$('input[name="products"]', form).forEach(cb => { if (preselect.has(cb.value)) cb.checked = true; });

    const rules = {
      name: v => v.trim().length >= 2 || 'Please tell us your name.',
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Please enter a valid email address so we can reply.',
      destination: v => v.trim().length >= 2 || 'Which country or port should we quote for?',
      message: (v, f) => (v.trim().length >= 10 || $$('input[name="products"]:checked', f).length > 0) || 'Choose at least one product or describe your requirement (10+ characters).',
    };
    const setErr = (name, msg) => {
      const el = form.elements[name];
      const err = $(`#err-${name}`, form);
      if (el && el.setAttribute) el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) err.textContent = msg || '';
    };
    const validate = () => {
      let first = null;
      Object.entries(rules).forEach(([name, fn]) => {
        const res = fn(form.elements[name].value, form);
        const msg = res === true ? '' : res;
        setErr(name, msg);
        if (msg && !first) first = form.elements[name];
      });
      return first;
    };
    Object.keys(rules).forEach(name => {
      const el = form.elements[name];
      el.addEventListener('blur', () => { if (el.value) { const r = rules[name](el.value, form); setErr(name, r === true ? '' : r); } });
      el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') { const r = rules[name](el.value, form); setErr(name, r === true ? '' : r); } });
    });
    const compose = () => {
      const f = form.elements;
      const products = $$('input[name="products"]:checked', form).map(c => c.dataset.name);
      const lines = [
        `Name: ${f.name.value.trim()}`,
        f.company.value.trim() && `Company: ${f.company.value.trim()}`,
        `Email: ${f.email.value.trim()}`,
        f.phone.value.trim() && `Phone: ${f.phone.value.trim()}`,
        `Destination: ${f.destination.value.trim()}`,
        products.length && `Products: ${products.join(', ')}`,
        f.quantity.value.trim() && `Quantity: ${f.quantity.value.trim()}`,
        f.timing.value && `Timing: ${f.timing.value}`,
        f.buyer.value && `Business type: ${f.buyer.value}`,
        '', f.message.value.trim(),
      ].filter(x => typeof x === 'string');
      const subject = `Enquiry${products.length ? ': ' + products.join(', ') : ''} — ${f.company.value.trim() || f.name.value.trim()}`;
      return { subject, body: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
    };
    const show = (ok, html) => {
      status.className = 'form__status show ' + (ok ? 'ok' : 'bad');
      status.innerHTML = html;
      status.setAttribute('tabindex', '-1');
      status.focus({ preventScroll: true });
      status.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    };
    const submit = channel => {
      const bad = validate();
      if (bad) {
        show(false, '<h3>A few details are missing</h3><p>Please check the highlighted fields and try again.</p>');
        setTimeout(() => bad.focus(), 300);
        return;
      }
      const { subject, body } = compose();
      const url = channel === 'whatsapp'
        ? `https://wa.me/${WA}?text=${encodeURIComponent(subject + '\n\n' + body)}`
        : `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      show(true, `<h3>Your enquiry is ready</h3><p>${channel === 'whatsapp' ? 'WhatsApp should open with your enquiry filled in. Just press send.' : 'Your email app should open with your enquiry filled in. Just press send.'} If nothing opened, copy the enquiry and send it to <a href="mailto:${EMAIL}">${EMAIL}</a>.</p><div class="row"><button type="button" class="btn btn--sm" data-copy>Copy enquiry</button><a class="btn btn--sm btn--ghost" href="${url}" ${channel === 'whatsapp' ? 'target="_blank" rel="noopener"' : ''}>Open again</a></div>`);
      $('[data-copy]', status).addEventListener('click', async e => {
        try { await navigator.clipboard.writeText(`To: ${EMAIL}\nSubject: ${subject}\n\n${body}`); e.target.textContent = 'Copied ✓'; }
        catch { e.target.textContent = 'Copy failed: select the text manually'; }
      });
      if (channel === 'whatsapp') window.open(url, '_blank', 'noopener'); else location.href = url;
    };
    form.addEventListener('submit', e => { e.preventDefault(); submit('email'); });
    $('[data-send-whatsapp]', form)?.addEventListener('click', () => submit('whatsapp'));
  }

  /* ---------- illustrative chart tabs (insights) ---------- */
  const chart = $('[data-chart]');
  if (chart) {
    const series = JSON.parse(chart.dataset.chart);
    const path = $('path.ln', chart);
    const draw = k => path.setAttribute('d', 'M' + series[k].map((v, i) => `${(i * 600 / (series[k].length - 1)).toFixed(0)} ${v}`).join(' L'));
    const tabs = $$('[data-series]');
    tabs.forEach(t => t.addEventListener('click', () => { tabs.forEach(x => x.setAttribute('aria-pressed', String(x === t))); draw(+t.dataset.series); }));
    draw(0);
  }

  /* ---------- quality hero: a loupe over the sample (decorative) ---------- */
  $$('[data-loupe]').forEach(fig => {
    const frame = fig.querySelector('.qs__frame'), pic = frame.querySelector('img'), lens = frame.querySelector('.qs__loupe');
    if (!lens || !pic) return;
    const Z = 2.4, calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    let tx = .62, ty = .42, x = tx, y = ty, raf = 0, seen = false, hover = false, t0 = performance.now();
    const place = () => {
      const w = frame.clientWidth, h = frame.clientHeight, ls = lens.offsetWidth;
      if (!lens.style.backgroundImage) lens.style.backgroundImage = `url("${pic.currentSrc || pic.src}")`;
      lens.style.setProperty('--lx', (x * w).toFixed(1) + 'px'); lens.style.setProperty('--ly', (y * h).toFixed(1) + 'px');
      lens.style.backgroundSize = `${(w * Z).toFixed(0)}px ${(h * Z).toFixed(0)}px`;
      lens.style.backgroundPosition = `${(ls / 2 - x * w * Z).toFixed(1)}px ${(ls / 2 - y * h * Z).toFixed(1)}px`;
    };
    const tick = now => {
      raf = 0; if (!seen) return;
      if (!hover && !calm.matches) { const t = (now - t0) / 1000; tx = .5 + Math.sin(t * .23) * .24; ty = .5 + Math.sin(t * .17 + 1.2) * .26; }
      x += (tx - x) * .06; y += (ty - y) * .06; place();
      if (!calm.matches || Math.abs(tx - x) + Math.abs(ty - y) > .002) raf = requestAnimationFrame(tick);
    };
    const go = () => { if (!raf && seen) raf = requestAnimationFrame(tick); };
    const ready = () => { fig.classList.add('is-loupe'); place(); go(); };
    if (pic.complete) ready(); else pic.addEventListener('load', ready, { once: true });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(frame);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      frame.addEventListener('pointermove', e => { const r = frame.getBoundingClientRect(); hover = true; tx = clamp((e.clientX - r.left) / r.width, .08, .92); ty = clamp((e.clientY - r.top) / r.height, .08, .92); go(); });
      frame.addEventListener('pointerleave', () => { hover = false; t0 = performance.now() - 2000; go(); });
    }
    addEventListener('resize', place, { passive: true });
  });

  onScroll();
})();
