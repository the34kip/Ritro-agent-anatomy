/* RITRO site: vanilla JS, no dependencies */
(function () {
  'use strict';

  var GAMES = window.RITRO_GAMES || [];
  var GENRES = window.RITRO_GENRES || {};
  var STATUS = window.RITRO_STATUS || {};
  var LIB_KEY = 'ritro.library.v1';
  var SELL_KEY = 'ritro.seller.games.v1';
  var NOTIFY_KEY = 'ritro.notify.v1';

  function toArray(list) { return Array.prototype.slice.call(list); }
  function faNum(n) {
    var digits = '0123456789', fa = '۰۱۲۳۴۵۶۷۸۹';
    return String(n).replace(/[0-9]/g, function (c) { return fa[digits.indexOf(c)]; });
  }
  function fmtPrice(n) {
    var s = String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    return faNum(s) + ' تومان';
  }
  function readJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function catalog() { return GAMES.slice(); }
  function sellerGames() {
    var list = readJson(SELL_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function normalizeSeller(g) {
    return {
      id: g.id, title: g.title, genre: g.genre || 'action', status: g.status === 'paused' ? 'paused' : 'selling',
      price: Number(g.price) || 0, rating: '—', cover: g.cover || 'assets/covers/cover-1.svg',
      developer: 'شما', version: g.version || '۱.۰', size: g.size || '—', desc: g.desc || '', seller: true
    };
  }
  function allGames() { return catalog().concat(sellerGames().map(normalizeSeller)); }
  function library() { var l = readJson(LIB_KEY, []); return Array.isArray(l) ? l : []; }
  function inLibrary(id) { return library().some(function (x) { return x.id === id; }); }
  function gameById(id) {
    return allGames().filter(function (g) { return g.id === id; })[0] || null;
  }
  function statusLabel(g) {
    if (g.seller) return g.status === 'paused' ? 'فروش متوقف' : 'در حال فروش';
    return STATUS[g.status] || g.status;
  }
  function priceLabel(g) {
    if (g.seller) return g.status === 'paused' ? 'فروش متوقف' : fmtPrice(g.price);
    if (g.status === 'released') return g.price > 0 ? fmtPrice(g.price) : 'رایگان';
    if (g.status === 'demo') return 'دمو رایگان';
    if (g.status === 'coming') return 'به‌زودی · ' + fmtPrice(g.price);
    return 'پیش‌فروش · ' + fmtPrice(g.price);
  }
  function isDevLike(g) { return !g.seller && (g.status === 'dev' || g.status === 'coming'); }

  /* ---------- card markup ---------- */
  function cardHtml(g) {
    var pausedSeller = g.seller && g.status === 'paused';
    var statusCls = 'status-' + (g.seller ? (pausedSeller ? 'coming' : 'demo') : g.status);
    var cta = inLibrary(g.id) ? 'در کتابخانه' :
      pausedSeller ? 'فروش متوقف' :
      (g.status === 'released' ? (g.price > 0 ? 'خرید' : 'دانلود') :
      g.status === 'demo' ? 'دمو' : g.status === 'coming' ? 'اطلاع بده' : g.seller ? 'خرید' : 'پیش‌فروش');
    var filterStatus = g.seller ? (pausedSeller ? 'paused' : 'released') : g.status;
    return '<a class="card" href="game.html?id=' + encodeURIComponent(g.id) + '" data-game data-title="' + esc(g.title) +
      '" data-genre="' + esc(g.genre) + '" data-status="' + esc(filterStatus) + '">' +
      '<div class="cover"><img src="' + esc(g.cover) + '" alt="کاور بازی ' + esc(g.title) + '" loading="lazy">' +
      '<span class="cover-status ' + statusCls + '">' + esc(statusLabel(g)) + '</span></div>' +
      '<div class="card-body"><div class="card-top"><span class="card-title">' + esc(g.title) + '</span><span class="rating">' + esc(g.rating) + '</span></div>' +
      '<div class="card-meta">' + esc(GENRES[g.genre] || g.genre) + '</div>' +
      '<div class="card-foot"><span class="card-price">' + esc(priceLabel(g)) + '</span><span class="card-cta">' + esc(cta) + '</span></div>' +
      '</div></a>';
  }

  /* ---------- hero slider ---------- */
  var slider = document.querySelector('[data-slider]');
  if (slider) {
    var slides = toArray(slider.querySelectorAll('.slide'));
    var dots = toArray(slider.querySelectorAll('.slider-dot'));
    var current = 0, timer = null;
    var show = function (i) {
      current = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('is-active', k === current); });
      dots.forEach(function (d, k) { d.classList.toggle('is-active', k === current); });
    };
    var next = function () { show(current + 1); };
    var prev = function () { show(current - 1); };
    var stop = function () { if (timer) { clearInterval(timer); timer = null; } };
    var start = function () { if (!timer) { timer = setInterval(next, 6000); } };
    toArray(slider.querySelectorAll('[data-slide-next]')).forEach(function (b) {
      b.addEventListener('click', function () { next(); stop(); start(); });
    });
    toArray(slider.querySelectorAll('[data-slide-prev]')).forEach(function (b) {
      b.addEventListener('click', function () { prev(); stop(); start(); });
    });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { show(k); stop(); start(); }); });
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    if (slides.length > 1) start();
  }

  /* ---------- row rails ---------- */
  toArray(document.querySelectorAll('[data-rail]')).forEach(function (rail) {
    var step = function (dir) {
      var card = rail.querySelector('.card');
      var w = card ? card.getBoundingClientRect().width + 14 : 260;
      rail.scrollBy({ left: dir * w * (document.dir === 'rtl' ? -1 : 1), behavior: 'smooth' });
    };
    var prevBtn = rail.parentNode.querySelector('[data-rail-prev]');
    var nextBtn = rail.parentNode.querySelector('[data-rail-next]');
    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
  });

  /* ---------- copy buttons ---------- */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-1000px';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  toArray(document.querySelectorAll('[data-copy]')).forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var value = btn.getAttribute('data-copy');
      var done = function (ok) {
        btn.textContent = ok ? 'کپی شد' : 'کپی نشد';
        btn.classList.add('is-copied');
        setTimeout(function () { btn.textContent = label; btn.classList.remove('is-copied'); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () { done(true); }, function () { done(fallbackCopy(value)); });
      } else { done(fallbackCopy(value)); }
    });
  });

  /* ---------- home rails: render cards from catalog + seller listings ---------- */
  var homeRails = toArray(document.querySelectorAll('[data-home-rail]'));
  homeRails.forEach(function (rail) {
    var mode = rail.getAttribute('data-home-rail');
    var items = allGames();
    if (mode === 'featured') items = items.slice(0, 3);
    if (mode === 'new') items = items.slice(3, 11);
    rail.innerHTML = items.map(cardHtml).join('');
  });

  /* ---------- games list filter ---------- */
  var grid = document.getElementById('games-grid');
  if (grid) {
    var all = allGames();
    grid.innerHTML = all.map(cardHtml).join('');
    var cards = toArray(grid.querySelectorAll('[data-game]'));
    var search = document.getElementById('game-search');
    var statusChips = toArray(document.querySelectorAll('[data-filter-status]'));
    var genreChips = toArray(document.querySelectorAll('[data-filter-genre]'));
    var countEl = document.getElementById('games-count');
    var emptyEl = document.getElementById('games-empty');
    var state = { q: '', status: 'all', genre: 'all' };

    var params = new URLSearchParams(window.location.search);
    if (params.get('q')) {
      state.q = params.get('q');
      if (search) search.value = state.q;
    }
    if (params.get('genre')) {
      state.genre = params.get('genre');
      genreChips.forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-filter-genre') === state.genre); });
    }
    var apply = function () {
      var shown = 0, q = state.q.trim().toLowerCase();
      cards.forEach(function (card) {
        var hay = (card.getAttribute('data-title') + ' ' + card.textContent).toLowerCase();
        var ok = (!q || hay.indexOf(q) !== -1) &&
          (state.status === 'all' || card.getAttribute('data-status') === state.status) &&
          (state.genre === 'all' || card.getAttribute('data-genre') === state.genre);
        card.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      if (countEl) countEl.textContent = faNum(shown) + ' بازی';
      if (emptyEl) emptyEl.classList.toggle('is-visible', shown === 0);
    };
    if (search) search.addEventListener('input', function () { state.q = search.value; apply(); });
    statusChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.status = chip.getAttribute('data-filter-status');
        statusChips.forEach(function (c) { c.classList.toggle('is-active', c === chip); });
        apply();
      });
    });
    genreChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.genre = chip.getAttribute('data-filter-genre');
        genreChips.forEach(function (c) { c.classList.toggle('is-active', c === chip); });
        apply();
      });
    });
    apply();
  }

  /* ---------- game detail page ---------- */
  var detail = document.getElementById('game-detail');
  if (detail) {
    var id = new URLSearchParams(window.location.search).get('id') || 'g-1';
    var g = gameById(id);
    if (!g) {
      detail.innerHTML = '<div class="game-panel"><h1>بازی پیدا نشد</h1><p class="game-desc">این بازی در فهرست نیست. <a href="games.html" style="border-bottom:1px solid currentColor">برگشت به بازی‌ها</a></p></div>';
    } else {
      document.title = 'RITRO | ' + g.title;
      renderDetail(g);
    }
  }
  function renderDetail(g) {
    var owned = inLibrary(g.id);
    var notifyList = readJson(NOTIFY_KEY, []);
    var notified = Array.isArray(notifyList) && notifyList.indexOf(g.id) !== -1;
    var devLike = isDevLike(g);
    var pausedSeller = g.seller && g.status === 'paused';
    var statusCls = 'status-' + (g.seller ? (pausedSeller ? 'coming' : 'demo') : g.status);
    var actionHtml;
    if (pausedSeller) {
      actionHtml = '<span class="state-note">فروش این بازی موقتاً متوقف شده است.</span>';
    } else if (owned) {
      actionHtml = '<span class="owned-badge">در کتابخانه شماست</span> <button class="btn btn-light" type="button" data-download="' + esc(g.id) + '">دانلود</button>';
    } else if (devLike) {
      actionHtml = '<button class="btn btn-light" type="button" data-notify="' + esc(g.id) + '">' + (notified ? 'اطلاع می‌دهم ✓' : 'اطلاع بده وقتی منتشر شد') + '</button>' +
        '<span class="state-note">' + (g.status === 'coming' ? 'تاریخ انتشار هنوز اعلام نشده.' : 'در حال ساخت است؛ قیمت پایه برای پیش‌فروش.') + '</span>' +
        (g.price > 0 ? ' <button class="btn" type="button" data-buy="' + esc(g.id) + '">پیش‌خرید</button>' : '');
    } else if (g.price > 0) {
      actionHtml = '<button class="btn btn-light" type="button" data-buy="' + esc(g.id) + '">' + (g.status === 'demo' ? 'خرید نسخه کامل' : 'خرید') + '</button>' +
        (g.status === 'demo' ? ' <button class="btn" type="button" data-download="' + esc(g.id) + '">دانلود دمو</button>' : '');
    } else {
      actionHtml = '<button class="btn btn-light" type="button" data-download="' + esc(g.id) + '">دانلود رایگان</button>';
    }

    detail.innerHTML =
      '<div class="game-layout">' +
        '<div class="game-cover"><img src="' + esc(g.cover) + '" alt="کاور بازی ' + esc(g.title) + '"></div>' +
        '<div class="game-panel">' +
          '<h1>' + esc(g.title) + '</h1>' +
          '<div class="game-sub">' + esc(g.developer) + ' · ' + esc(GENRES[g.genre] || g.genre) + '</div>' +
          '<div class="game-tags"><span class="tag tag-status ' + statusCls + '">' + esc(statusLabel(g)) + '</span>' +
            '<span class="tag">امتیاز ' + esc(g.rating) + '</span>' + (g.seller ? '<span class="tag">فروش شما</span>' : '') + '</div>' +
          '<p class="game-desc">' + esc(g.desc) + '</p>' +
          '<div class="buy-box">' +
            '<div class="buy-row"><span class="price">' + esc(priceLabel(g)) + '</span>' +
              '<span class="price-note">' + (owned ? 'خریداری‌شده' : pausedSeller ? 'فروش متوقف' : devLike ? 'رزرو/اطلاع‌رسانی' : 'پرداخت نمایشی · تحویل فوری') + '</span></div>' +
            '<div class="buy-row" style="margin-top:10px">' + actionHtml + '</div>' +
            '<div class="buy-confirm" id="buy-confirm">' +
              '<p>مبلغ ' + esc(fmtPrice(g.price)) + ' از کیف پول نمایشی کم می‌شود و بازی به کتابخانه‌ات اضافه می‌شود. ادامه؟</p>' +
              '<button class="btn btn-light" type="button" data-buy-confirm="' + esc(g.id) + '">تأیید خرید</button> ' +
              '<button class="btn" type="button" data-buy-cancel>انصراف</button>' +
            '</div>' +
          '</div>' +
          '<div class="specs">' +
            '<div class="spec"><b>DEVELOPER</b><span>' + esc(g.developer) + '</span></div>' +
            '<div class="spec"><b>VERSION</b><span>' + esc(g.version) + '</span></div>' +
            '<div class="spec"><b>SIZE</b><span>' + esc(g.size) + '</span></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    toArray(detail.querySelectorAll('[data-buy]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var box = document.getElementById('buy-confirm');
        if (box) box.classList.add('is-open');
      });
    });
    var cancel = detail.querySelector('[data-buy-cancel]');
    if (cancel) cancel.addEventListener('click', function () {
      var box = document.getElementById('buy-confirm');
      if (box) box.classList.remove('is-open');
    });
    var confirmBtn = detail.querySelector('[data-buy-confirm]');
    if (confirmBtn) confirmBtn.addEventListener('click', function () {
      var lib = library();
      if (!inLibrary(g.id)) {
        lib.push({ id: g.id, title: g.title, price: g.price, seller: !!g.seller, date: Date.now() });
        writeJson(LIB_KEY, lib);
      }
      renderDetail(g);
      var note = document.getElementById('buy-done');
      if (note) note.textContent = 'خرید ثبت شد و بازی در کتابخانه‌ات قرار گرفت.';
    });
    toArray(detail.querySelectorAll('[data-notify]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var list = readJson(NOTIFY_KEY, []);
        if (!Array.isArray(list)) list = [];
        var i = list.indexOf(g.id);
        if (i === -1) list.push(g.id); else list.splice(i, 1);
        writeJson(NOTIFY_KEY, list);
        renderDetail(g);
      });
    });
    toArray(detail.querySelectorAll('[data-download]')).forEach(function (b) {
      b.addEventListener('click', function () {
        b.textContent = 'دانلود شروع شد';
        b.classList.add('is-copied');
      });
    });

    var related = document.getElementById('game-related');
    if (related) {
      var rel = allGames().filter(function (x) { return x.id !== g.id && x.genre === g.genre; }).slice(0, 4);
      if (rel.length < 4) {
        allGames().forEach(function (x) { if (rel.length < 4 && x.id !== g.id && rel.indexOf(x) === -1) rel.push(x); });
      }
      related.innerHTML = rel.map(cardHtml).join('');
    }
  }

  /* ---------- team board ---------- */
  var postsList = document.getElementById('team-posts');
  if (postsList) {
    var roleChips = toArray(document.querySelectorAll('[data-filter-role]'));
    var teamCount = document.getElementById('team-count');
    var roleFilter = 'all';
    var ROLE_LABELS = { programmer: 'برنامه‌نویس', artist: 'آرتیست', musician: 'موزیسین', designer: 'طراح بازی', writer: 'نویسنده' };
    var STORE = 'ritro.team.posts.v1';
    var applyRole = function () {
      var shown = 0;
      toArray(postsList.querySelectorAll('.post')).forEach(function (post) {
        var ok = roleFilter === 'all' || post.getAttribute('data-role') === roleFilter;
        post.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      if (teamCount) teamCount.textContent = faNum(shown) + ' درخواست';
    };
    roleChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        roleFilter = chip.getAttribute('data-filter-role');
        roleChips.forEach(function (c) { c.classList.toggle('is-active', c === chip); });
        applyRole();
      });
    });
    var renderPost = function (p, prepend) {
      var art = document.createElement('article');
      art.className = 'post';
      art.setAttribute('data-role', p.role);
      art.innerHTML = '<div class="post-main"><h3>' + esc(p.game) + '</h3><p class="post-desc">' + esc(p.text) +
        '</p><div class="post-author">' + esc(p.author) + ' · ' + esc(p.time) + '</div></div>' +
        '<div class="post-side"><span class="role-tag">' + esc(ROLE_LABELS[p.role] || p.role) +
        '</span><span class="post-status open">باز</span></div>';
      if (prepend && postsList.firstChild) postsList.insertBefore(art, postsList.firstChild);
      else postsList.appendChild(art);
      return art;
    };
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch (e) { saved = []; }
    if (Array.isArray(saved)) saved.forEach(function (p) { renderPost(p, true); });
    applyRole();

    var form = document.getElementById('team-form');
    var msg = document.getElementById('team-form-msg');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var game = form.elements.game.value.trim();
        var role = form.elements.role.value;
        var text = form.elements.text.value.trim();
        var contact = form.elements.contact.value.trim();
        if (!game || !text || !contact) {
          if (msg) { msg.textContent = 'نام بازی، راه ارتباط و توضیح را کامل کن.'; msg.classList.add('is-visible'); }
          return;
        }
        var post = { game: game, role: role, text: text, contact: contact, author: 'تو', time: 'همین حالا' };
        saved.push(post);
        writeJson(STORE, saved);
        renderPost(post, true);
        applyRole();
        form.reset();
        if (msg) { msg.textContent = 'درخواستت به فهرست اضافه شد. این فرم نمایشی است و فقط در همین مرورگر ذخیره می‌شود.'; msg.classList.add('is-visible'); }
      });
    }
  }

  /* ---------- panel ---------- */
  var panelRoot = document.querySelector('.panel-layout');
  if (panelRoot) {
    renderPanel();
    var tabs = toArray(document.querySelectorAll('[data-tab]'));
    var openTab = function (name) {
      toArray(document.querySelectorAll('.panel-section')).forEach(function (s) {
        s.classList.toggle('is-active', s.id === 'tab-' + name);
      });
      tabs.forEach(function (t) {
        t.classList.toggle('is-active', t.classList.contains('side-link') && t.getAttribute('data-tab') === name);
      });
    };
    tabs.forEach(function (t) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        openTab(t.getAttribute('data-tab'));
        if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + t.getAttribute('data-tab'));
      });
    });
    var hash = window.location.hash.replace('#', '');
    if (hash && document.getElementById('tab-' + hash)) openTab(hash); else openTab('profile');

    var settingsForm = document.getElementById('panel-settings-form');
    if (settingsForm) {
      settingsForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('panel-settings-msg');
        if (msg) { msg.textContent = 'پروفایل ذخیره شد (نمایشی، فقط در همین مرورگر).'; msg.classList.add('is-visible'); }
      });
    }
  }

  function renderPanel() {
    var libEl = document.getElementById('library-list');
    var statsEl = document.getElementById('library-stats');
    if (libEl) {
      var lib = library();
      var total = lib.reduce(function (s, x) { return s + (Number(x.price) || 0); }, 0);
      if (statsEl) {
        statsEl.innerHTML = '<div class="stat"><b>OWNED</b><span>' + faNum(lib.length) + '</span></div>' +
          '<div class="stat"><b>SPENT</b><span>' + fmtPrice(total) + '</span></div>' +
          '<div class="stat"><b>NOTIFY</b><span>' + faNum((readJson(NOTIFY_KEY, []) || []).length) + '</span></div>';
      }
      if (!lib.length) {
        libEl.innerHTML = '<p class="form-note">هنوز بازی‌ای نخریدی. از صفحهٔ <a href="games.html" style="color:inherit;border-bottom:1px solid currentColor">بازی‌ها</a> یکی انتخاب کن.</p>';
      } else {
        libEl.innerHTML = lib.slice().reverse().map(function (x) {
          var gm = gameById(x.id);
          if (!gm) return '';
          return '<div class="list-row"><span class="row-title">' + esc(gm.title) + '</span>' +
            '<span class="row-meta">' + esc(fmtPrice(x.price)) + ' · <a href="game.html?id=' + encodeURIComponent(gm.id) + '" style="border-bottom:1px solid currentColor">صفحه بازی</a></span></div>';
        }).join('');
      }
    }

    var sellEl = document.getElementById('seller-list');
    var sellStats = document.getElementById('seller-stats');
    if (sellEl) {
      var mine = sellerGames();
      var active = mine.filter(function (x) { return x.status !== 'paused'; });
      var soldCount = library().filter(function (x) { return x.seller; }).length;
      if (sellStats) {
        sellStats.innerHTML = '<div class="stat"><b>LISTINGS</b><span>' + faNum(mine.length) + '</span></div>' +
          '<div class="stat"><b>ACTIVE</b><span>' + faNum(active.length) + '</span></div>' +
          '<div class="stat"><b>SOLD</b><span>' + faNum(soldCount) + '</span></div>';
      }
      if (!mine.length) {
        sellEl.innerHTML = '<p class="form-note">هنوز بازی‌ای برای فروش ثبت نکردی. فرم پایین را پر کن تا بازی‌ات در فهرست بازی‌ها ظاهر شود.</p>';
      } else {
        sellEl.innerHTML = mine.slice().reverse().map(function (x) {
          var paused = x.status === 'paused';
          return '<div class="list-row" data-sell-row="' + esc(x.id) + '">' +
            '<span class="row-title">' + esc(x.title) + ' <span class="row-meta">· ' + (paused ? 'فروش متوقف' : fmtPrice(x.price)) + '</span></span>' +
            '<span class="row-meta">' +
            '<button class="btn" type="button" data-sell-toggle="' + esc(x.id) + '" style="padding:2px 8px;font-size:11.5px">' + (paused ? 'فعال کردن فروش' : 'توقف فروش') + '</button> ' +
            '<button class="btn" type="button" data-sell-price="' + esc(x.id) + '" style="padding:2px 8px;font-size:11.5px">تغییر قیمت</button> ' +
            '<button class="btn" type="button" data-sell-delete="' + esc(x.id) + '" style="padding:2px 8px;font-size:11.5px">حذف</button>' +
            '</span></div>';
        }).join('');
        toArray(sellEl.querySelectorAll('[data-sell-toggle]')).forEach(function (b) {
          b.addEventListener('click', function () {
            var list = sellerGames();
            list.forEach(function (x) { if (x.id === b.getAttribute('data-sell-toggle')) x.status = x.status === 'paused' ? 'active' : 'paused'; });
            writeJson(SELL_KEY, list); renderPanel();
          });
        });
        toArray(sellEl.querySelectorAll('[data-sell-price]')).forEach(function (b) {
          b.addEventListener('click', function () {
            var sid = b.getAttribute('data-sell-price');
            var game = sellerGames().filter(function (x) { return x.id === sid; })[0];
            if (!game) return;
            var v = window.prompt('قیمت جدید به تومان:', game.price);
            if (v == null) return;
            var n = Number(String(v).replace(/[^\d]/g, ''));
            if (!n || n < 0) return;
            var list = sellerGames();
            list.forEach(function (x) { if (x.id === sid) x.price = n; });
            writeJson(SELL_KEY, list); renderPanel();
          });
        });
        toArray(sellEl.querySelectorAll('[data-sell-delete]')).forEach(function (b) {
          b.addEventListener('click', function () {
            var list = sellerGames().filter(function (x) { return x.id !== b.getAttribute('data-sell-delete'); });
            writeJson(SELL_KEY, list); renderPanel();
          });
        });
      }
    }

    var sellerForm = document.getElementById('seller-form');
    if (sellerForm) {
      sellerForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('seller-msg');
        var title = sellerForm.elements.title.value.trim();
        var genre = sellerForm.elements.genre.value;
        var price = Number(String(sellerForm.elements.price.value).replace(/[^\d]/g, ''));
        var desc = sellerForm.elements.desc.value.trim();
        var cover = sellerForm.elements.cover.value.trim() || 'assets/covers/cover-1.svg';
        var version = sellerForm.elements.version.value.trim() || '۱.۰';
        if (!title || !desc) {
          if (msg) { msg.textContent = 'نام بازی و توضیح را کامل کن.'; msg.classList.add('is-visible'); }
          return;
        }
        var list = sellerGames();
        list.push({
          id: 's-' + Date.now().toString(36), title: title, genre: genre, status: 'active',
          price: price || 0, desc: desc, cover: cover, version: version, size: sellerForm.elements.size.value.trim() || '—'
        });
        writeJson(SELL_KEY, list);
        sellerForm.reset();
        renderPanel();
        if (msg) { msg.textContent = 'بازی برای فروش ثبت شد و در فهرست بازی‌ها و صفحهٔ بازی دیده می‌شود.'; msg.classList.add('is-visible'); }
      });
    }
  }
})();
