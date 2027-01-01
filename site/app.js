/* RITRO site skeleton: vanilla JS, no dependencies */
(function () {
  'use strict';

  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function faNum(n) {
    var digits = '0123456789';
    var fa = '۰۱۲۳۴۵۶۷۸۹';
    return String(n).replace(/[0-9]/g, function (c) {
      return fa[digits.indexOf(c)];
    });
  }

  /* ---------- hero slider ---------- */
  var slider = document.querySelector('[data-slider]');
  if (slider) {
    var slides = toArray(slider.querySelectorAll('.slide'));
    var dots = toArray(slider.querySelectorAll('.slider-dot'));
    var current = 0;
    var timer = null;

    var show = function (i) {
      current = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) {
        s.classList.toggle('is-active', k === current);
      });
      dots.forEach(function (d, k) {
        d.classList.toggle('is-active', k === current);
      });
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
    dots.forEach(function (d, k) {
      d.addEventListener('click', function () { show(k); stop(); start(); });
    });
    slider.addEventListener('mouseenter', stop);
    slider.addEventListener('mouseleave', start);
    if (slides.length > 1) { start(); }
  }

  /* ---------- copy buttons ---------- */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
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
        setTimeout(function () {
          btn.textContent = label;
          btn.classList.remove('is-copied');
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(
          function () { done(true); },
          function () { done(fallbackCopy(value)); }
        );
      } else {
        done(fallbackCopy(value));
      }
    });
  });

  /* ---------- games list filter ---------- */
  var grid = document.getElementById('games-grid');
  if (grid) {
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
      if (search) { search.value = state.q; }
    }

    var apply = function () {
      var shown = 0;
      var q = state.q.trim().toLowerCase();
      cards.forEach(function (card) {
        var hay = (card.getAttribute('data-title') + ' ' + card.textContent).toLowerCase();
        var genre = card.getAttribute('data-genre');
        var status = card.getAttribute('data-status');
        var ok = (!q || hay.indexOf(q) !== -1) &&
          (state.status === 'all' || status === state.status) &&
          (state.genre === 'all' || genre === state.genre);
        card.style.display = ok ? '' : 'none';
        if (ok) { shown++; }
      });
      if (countEl) { countEl.textContent = faNum(shown) + ' بازی'; }
      if (emptyEl) { emptyEl.classList.toggle('is-visible', shown === 0); }
    };

    if (search) {
      search.addEventListener('input', function () {
        state.q = search.value;
        apply();
      });
    }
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

  /* ---------- team board: filter + demo post form ---------- */
  var postsList = document.getElementById('team-posts');
  if (postsList) {
    var roleChips = toArray(document.querySelectorAll('[data-filter-role]'));
    var teamCount = document.getElementById('team-count');
    var roleFilter = 'all';
    var ROLE_LABELS = {
      programmer: 'برنامه‌نویس',
      artist: 'آرتیست',
      musician: 'موزیسین',
      designer: 'طراح بازی',
      writer: 'نویسنده'
    };
    var STORE = 'ritro.team.posts.v1';

    var applyRole = function () {
      var shown = 0;
      toArray(postsList.querySelectorAll('.post')).forEach(function (post) {
        var ok = roleFilter === 'all' || post.getAttribute('data-role') === roleFilter;
        post.style.display = ok ? '' : 'none';
        if (ok) { shown++; }
      });
      if (teamCount) { teamCount.textContent = faNum(shown) + ' درخواست'; }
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

      var main = document.createElement('div');
      main.className = 'post-main';
      var h = document.createElement('h3');
      h.textContent = p.game;
      var d = document.createElement('p');
      d.className = 'post-desc';
      d.textContent = p.text;
      var a = document.createElement('div');
      a.className = 'post-author';
      a.textContent = p.author + ' · ' + p.time;
      main.appendChild(h);
      main.appendChild(d);
      main.appendChild(a);

      var side = document.createElement('div');
      side.className = 'post-side';
      var tag = document.createElement('span');
      tag.className = 'role-tag';
      tag.textContent = ROLE_LABELS[p.role] || p.role;
      var st = document.createElement('span');
      st.className = 'post-status open';
      st.textContent = 'باز';
      side.appendChild(tag);
      side.appendChild(st);

      art.appendChild(main);
      art.appendChild(side);
      if (prepend && postsList.firstChild) {
        postsList.insertBefore(art, postsList.firstChild);
      } else {
        postsList.appendChild(art);
      }
      return art;
    };

    var saved = [];
    try { saved = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch (e) { saved = []; }
    if (Array.isArray(saved)) {
      saved.forEach(function (p) { renderPost(p, true); });
    }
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
          if (msg) {
            msg.textContent = 'نام بازی، راه ارتباط و توضیح را کامل کن.';
            msg.classList.add('is-visible');
          }
          return;
        }
        var post = { game: game, role: role, text: text, contact: contact, author: 'تو', time: 'همین حالا' };
        saved.push(post);
        try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (err) { /* storage full or blocked */ }
        renderPost(post, true);
        applyRole();
        form.reset();
        if (msg) {
          msg.textContent = 'درخواستت به فهرست اضافه شد. این فرم نمایشی است و فقط در همین مرورگر ذخیره می‌شود.';
          msg.classList.add('is-visible');
        }
      });
    }
  }

  /* ---------- panel tabs ---------- */
  var tabs = toArray(document.querySelectorAll('[data-tab]'));
  if (tabs.length) {
    var openTab = function (name) {
      toArray(document.querySelectorAll('.panel-section')).forEach(function (s) {
        s.classList.toggle('is-active', s.id === 'tab-' + name);
      });
      tabs.forEach(function (t) {
        if (t.classList.contains('side-link') || t.hasAttribute('data-tab')) {
          t.classList.toggle('is-active', t.getAttribute('data-tab') === name && t.classList.contains('side-link'));
        }
      });
    };
    tabs.forEach(function (t) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        var name = t.getAttribute('data-tab');
        openTab(name);
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', '#' + name);
        }
      });
    });
    var hash = window.location.hash.replace('#', '');
    if (hash && document.getElementById('tab-' + hash)) {
      openTab(hash);
    } else {
      openTab('profile');
    }
  }

  /* ---------- panel settings demo form ---------- */
  var settingsForm = document.getElementById('panel-settings-form');
  if (settingsForm) {
    settingsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('panel-settings-msg');
      if (msg) {
        msg.textContent = 'این اسکلت استاتیک است؛ ذخیره‌سازی هنوز به سرور وصل نیست.';
        msg.classList.add('is-visible');
      }
    });
  }
})();
