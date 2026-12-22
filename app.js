(function () {
  'use strict';

  var STAGES = [
    { title: 'Заявка принята', hint: 'Мы получили вашу заявку' },
    { title: 'Подбор товаров', hint: 'Подбираем аналоги и поставщиков' },
    { title: 'Предложение готово', hint: 'Ждём вашего решения' },
    { title: 'Согласовано', hint: 'Счёт выставлен, ждём оплату' },
    { title: 'Отгрузка', hint: 'Собираем и отправляем заказ' }
  ];

  // Демо-состояния: stage — текущий этап, paid — оплачен ли счёт.
  var STATES = [
    { tab: 'Принята', stage: 0, paid: false, matched: 0, lead: 'Заявка принята. Скоро начнём подбор позиций.' },
    { tab: 'Подбор (сейчас)', stage: 1, paid: false, matched: 9, lead: 'Подобрано 9 из 10 позиций. Остальные в работе.' },
    { tab: 'Предложение готово', stage: 2, paid: false, matched: 9, lead: 'Предложение по подобранным позициям готово, нужно ваше решение.' },
    { tab: 'Согласовано', stage: 3, paid: false, matched: 9, lead: 'Вы согласовали предложение. Остаётся оплатить счёт.' },
    { tab: 'Оплачен, отгрузка', stage: 4, paid: true, matched: 9, lead: 'Оплата получена. Готовим отгрузку.' }
  ];

  // События для блока «История заявки» (демо-время, вымышленное); показываем те, что уже случились.
  var EVENTS = [
    { at: 0, time: '22 дек, 09:12', text: 'Приняли вашу заявку и взяли в работу' },
    { at: 1, time: '22 дек, 10:40', text: 'Начали подбор: сверяем каталог и наличие' },
    { at: 1, time: '22 дек, 13:05', text: 'Подобрали 9 позиций из 10', after: true },
    { at: 2, time: '22 дек, 15:30', text: 'Собрали предложение и счёт по 9 позициям' },
    { at: 3, time: '22 дек, 16:02', text: 'Вы согласовали предложение' },
    { at: 4, time: '23 дек, 09:20', text: 'Получили оплату, передали на склад' }
  ];

  var GREETING = [
    'Здравствуйте! Мы получили вашу заявку и скоро возьмёмся за подбор.',
    'Почти всё готово: девять позиций подобраны, над последней ещё работаем.',
    'Предложение готово. Посмотрите и решите, как вам удобнее.',
    'Спасибо, что согласовали! Остаётся оплатить счёт.',
    'Спасибо за оплату! Собираем заказ к отгрузке.'
  ];

  var DEFAULT_STATE = 1;
  var order = null;
  var current = DEFAULT_STATE;
  var firstRender = true;

  var app = document.getElementById('app');
  var tabsEl = document.getElementById('demoTabs');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function rub(kop) {
    var v = kop / 100;
    return v.toLocaleString('ru-RU', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' ₽';
  }

  function plural(n, a, b, c) {
    var m = Math.abs(n) % 100, d = m % 10;
    if (m > 10 && m < 20) return c;
    if (d > 1 && d < 5) return b;
    if (d === 1) return a;
    return c;
  }

  // ---------- theme ----------
  document.getElementById('themeToggle').addEventListener('click', function () {
    var root = document.documentElement;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // ---------- tabs ----------
  function renderTabs() {
    tabsEl.innerHTML = STATES.map(function (s, i) {
      return '<button class="tab" role="tab" type="button" data-i="' + i + '" aria-selected="' + (i === current) + '">' + esc(s.tab) + '</button>';
    }).join('');
  }
  tabsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.tab');
    if (b) setState(+b.getAttribute('data-i'));
  });

  function setState(i) {
    current = i;
    try { history.replaceState(null, '', '#s' + i); } catch (e) {}
    renderTabs();
    render();
  }

  // ---------- render pieces ----------
  function heroHtml(st, pricedCount, total) {
    var p = order.payer;
    var payBadge = st.paid
      ? '<span class="badge badge--paid"><span class="badge__dot"></span>Оплачен</span>'
      : '<span class="badge"><span class="badge__dot"></span>Не оплачен</span>';
    var pct = Math.round(st.matched / total * 100);
    return '<section class="hero reveal">' +
      '<div class="hero__top">' +
        '<div><div class="eyebrow">Заявка</div><h1 class="hero__title">№ ' + esc(order.number) + '</h1></div>' +
        '<div class="badges">' +
          '<span class="badge"><span class="badge__dot"></span>' + esc(STAGES[st.stage].title) + '</span>' + payBadge +
        '</div>' +
      '</div>' +
      '<p class="hero__lead">' + esc(GREETING[st.stage]) + '</p>' +
      '<p class="hero__sub">' + esc(st.lead) + '</p>' +
      '<div class="progress">' +
        '<div class="progress__row"><span>Подобрано позиций</span><span class="num">' + st.matched + ' из ' + total + '</span></div>' +
        '<div class="progress__track"><div class="progress__fill" style="width:' + pct + '%"></div></div>' +
      '</div>' +
      '<dl class="meta">' +
        '<div><dt>Плательщик</dt><dd>' + esc(p.name) + '</dd></div>' +
        '<div><dt>ИНН / КПП</dt><dd class="num">' + esc(p.inn) + ' / ' + esc(p.kpp) + '</dd></div>' +
        '<div><dt>Адрес</dt><dd>' + esc(p.address) + '</dd></div>' +
        '<div><dt>E-mail</dt><dd>' + esc(p.email) + '</dd></div>' +
      '</dl>' +
    '</section>';
  }

  function stagesHtml(st) {
    var lis = STAGES.map(function (s, i) {
      var cls = i < st.stage ? 'stage--done' : (i === st.stage && !(st.paid && i === 4) ? 'stage--current' : '');
      if (st.paid && i === 4) cls = 'stage--done';
      var mark = cls === 'stage--done' ? '✓' : (i + 1);
      return '<li class="stage ' + cls + '"><span class="stage__dot">' + mark + '</span>' +
        '<span class="stage__title">' + esc(s.title) + '</span>' +
        '<span class="stage__hint">' + esc(s.hint) + '</span></li>';
    }).join('');
    return '<section class="card reveal">' +
      '<div class="stages__head"><h2 class="h2">Статус обработки</h2>' +
      '<span class="muted">Оплата отображается отдельно и не зависит от этапа подбора</span></div>' +
      '<ol class="stages">' + lis + '</ol></section>';
  }

  function nextHtml(st, pendingCount) {
    var icon = '→', title, text, actions = '', cls = 'next';
    switch (st.stage) {
      case 0:
        cls += ' next--wait'; icon = '…';
        title = 'От вас ничего не требуется';
        text = 'Мы начнём подбор в ближайшее время. Статус обновится автоматически.';
        break;
      case 1:
        cls += ' next--wait'; icon = '…';
        title = 'От вас ничего не требуется';
        text = 'Подбираем последнюю позицию. Когда предложение будет готово, мы сообщим. Счёт по подобранным позициям уже можно скачать.';
        break;
      case 2:
        title = 'Нужно ваше решение';
        text = 'Можно согласовать предложение по 9 позициям уже сейчас, либо подождать, пока найдём 10-ю.';
        actions = '<div class="next__actions">' +
          '<button class="btn btn--primary" type="button" data-act="approve">Согласовать по 9 позициям</button>' +
          '<button class="btn" type="button" data-act="wait">Подождать подбор 10-й</button></div>';
        break;
      case 3:
        title = 'Оплатите счёт';
        text = 'Предложение согласовано. После оплаты мы сразу передадим заказ на отгрузку.';
        actions = '<div class="next__actions"><button class="btn btn--primary" type="button" data-act="pay">Оплатить (демо)</button></div>';
        break;
      default:
        cls += ' next--wait'; icon = '✓';
        title = 'Оплата получена';
        text = 'Заказ по 9 позициям передан на отгрузку. По 10-й позиции мы свяжемся с вами отдельно.';
    }
    return '<section class="card ' + cls + ' reveal">' +
      '<div class="next__icon" aria-hidden="true">' + icon + '</div>' +
      '<div><div class="next__title">' + esc(title) + '</div><p class="next__text">' + esc(text) + '</p>' + actions + '</div></section>';
  }

  function rowHtml(it, idx, st) {
    var matched = it.status === 'matched' && idx < st.matched;
    var n = '<div class="row__n">' + (idx + 1) + '</div>';
    var client = '<div class="row__client"><span class="row__label">Вы просили</span>' + esc(it.clientName) + '</div>';
    if (matched) {
      return '<div class="row" style="animation-delay:' + idx * 30 + 'ms">' + n + client +
        '<div class="row__supplier-wrap"><span class="row__label">Предложено</span>' +
          '<div class="row__supplier">' + esc(it.supplierName) + '<span class="row__sku">Арт. ' + esc(it.supplierSku) + '</span>' +
          '<span class="row__eta">Отгрузка: ' + esc(it.shippingEta) + '</span></div></div>' +
        '<div class="row__qty right num">' + esc(it.quantity) + ' ' + esc(it.unit) + '</div>' +
        '<div class="row__price right num">' + rub(it.unitPriceKopecks) + '</div>' +
        '<div class="row__sum right num">' + rub(it.lineTotalKopecks) + '</div></div>';
    }
    var queued = it.status === 'matched';
    var cls = queued ? 'row row--queued' : 'row row--pending';
    var chip = queued ? '<span class="chip">В очереди на подбор</span>' : '<span class="chip chip--warn">Ожидает подбора</span>';
    var note = queued ? '' : '<p class="pending-note"><span aria-hidden="true">🔎</span> Ещё ищем, чтобы предложить подходящий вариант, а не первый попавшийся. Цена и срок появятся, как только найдём; в итог эта позиция пока не входит.</p>';
    return '<div class="' + cls + '" style="animation-delay:' + idx * 30 + 'ms">' + n + client +
      '<div class="row__supplier-wrap"><span class="row__label">Предложено</span>' + chip + note + '</div>' +
      '<div class="row__qty right num">' + esc(it.quantity) + ' ' + esc(it.unit) + '</div>' +
      '<div class="row__price right dash">—</div><div class="row__sum right dash">—</div></div>';
  }

  function itemsHtml(st) {
    var rows = order.items.map(function (it, i) { return rowHtml(it, i, st); }).join('');
    return '<section class="card items reveal">' +
      '<div class="items__head"><h2 class="h2">Позиции заявки</h2><span class="muted">Что вы просили → что мы предлагаем</span></div>' +
      '<div class="table"><div class="thead"><div>№</div><div>Вы просили</div><div>Предложено</div>' +
      '<div class="right">Кол-во</div><div class="right">Цена за ед.</div><div class="right">Сумма</div></div>' +
      '<div class="rows">' + rows + '</div></div></section>';
  }

  function historyHtml(st) {
    var shown = EVENTS.filter(function (e) {
      if (e.at < st.stage) return true;
      if (e.at === st.stage) return !!e.after ? st.stage === 1 && st.matched === 9 : true;
      return false;
    }).slice().reverse();
    var lis = shown.map(function (e, i) {
      return '<li class="hist__item' + (i === 0 ? ' hist__item--new' : '') + '"><span class="hist__time">' + esc(e.time) + '</span><span>' + esc(e.text) + '</span></li>';
    }).join('');
    return '<section class="card reveal"><h2 class="h2">История заявки</h2><ul class="hist">' + lis + '</ul></section>';
  }

  function helpHtml() {
    return '<section class="card help reveal">' +
      '<div class="help__emoji" aria-hidden="true">💬</div>' +
      '<div><div class="next__title">Есть вопрос по заявке?</div>' +
      '<p class="next__text">Напишите нам, обычно отвечаем в течение рабочего дня. Назовите номер заявки ' + esc(order.number) + '.</p>' +
      '<div class="next__actions"><a class="btn" href="mailto:support@example.com?subject=%D0%97%D0%B0%D1%8F%D0%B2%D0%BA%D0%B0%20' + esc(order.number) + '">Написать нам</a></div></div></section>';
  }

  function summaryHtml(st, total) {
    var pending = total - st.matched;
    var sum = 0;
    order.items.forEach(function (it, i) { if (it.status === 'matched' && i < st.matched) sum += it.lineTotalKopecks; });
    var hasSum = st.matched > 0;
    var note;
    if (!hasSum) {
      note = '<div class="sum__note">Итог появится после подбора позиций.</div>';
    } else if (pending > 0) {
      note = '<div class="sum__note"><b>Итог предварительный.</b> Он посчитан по ' + st.matched + ' из ' + total + ' позиций. ' +
        'Когда мы подберём ' + (pending === 1 ? 'оставшуюся позицию' : 'оставшиеся позиции') + ', сумма вырастет. Также цены и сроки могут измениться, если поставщик скорректирует условия.</div>';
    } else {
      note = '<div class="sum__note sum__note--ok">Все позиции подобраны, итог окончательный.</div>';
    }
    var invoiceOk = hasSum && st.stage >= 1;
    var invoice = '<a class="btn btn--primary btn--block" id="invoiceBtn" href="' + 'assets/' + esc(order.invoice.filename) + '" download="Счёт-DEMO-' + esc(order.number) + '.pdf"' +
      (invoiceOk ? '' : ' aria-disabled="true" tabindex="-1"') + '>Скачать счёт (PDF)</a>' +
      '<p class="sum__hint">' + (invoiceOk ? 'Счёт ' + esc(order.invoice.number) + ' по подобранным позициям. Демонстрационный документ.' : 'Счёт станет доступен после подбора позиций.') + '</p>';
    return '<section class="card reveal">' +
      '<h2 class="h2">Итог</h2>' +
      '<div class="sum__line"><span>Подобрано</span><span class="num">' + st.matched + ' из ' + total + '</span></div>' +
      '<div class="sum__line"><span>Ожидают подбора</span><span class="num">' + pending + '</span></div>' +
      '<div class="sum__line"><span>Оплата</span><span>' + (st.paid ? 'Оплачен' : 'Не оплачен') + '</span></div>' +
      '<div class="sum__total"><div class="sum__total-label">' + (pending > 0 && hasSum ? 'Предварительная сумма' : 'Сумма') + '</div>' +
      '<div class="sum__total-value num">' + (hasSum ? rub(sum) : '—') + '</div></div>' +
      note + '<div class="sum__invoice">' + invoice + '</div></section>';
  }

  function render() {
    var st = STATES[current];
    var total = order.items.length;
    var html = heroHtml(st, st.matched, total) +
      '<div class="layout"><div class="layout__main">' + stagesHtml(st) + nextHtml(st) + itemsHtml(st) + '</div>' +
      '<aside class="layout__side">' + summaryHtml(st, total) + historyHtml(st) + helpHtml() + '</aside></div>';
    app.innerHTML = html;
    var btn = document.getElementById('invoiceBtn');
    if (btn) btn.addEventListener('click', function (e) { if (btn.getAttribute('aria-disabled') === 'true') e.preventDefault(); });
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'approve') setState(3);
    else if (a === 'wait') setState(1);
    else if (a === 'pay') setState(4);
  });

  // ---------- load ----------
  function init() {
    var m = /^#s(\d)$/.exec(location.hash);
    if (m && STATES[+m[1]]) current = +m[1];
    renderTabs();
    fetch('data/order.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { order = d; render(); })
      .catch(function () {
        app.innerHTML = '<section class="card"><h2 class="h2">Не удалось загрузить заявку</h2><p class="muted">Откройте страницу через веб-сервер (например, python -m http.server), а не как файл.</p></section>';
      });
  }
  init();
})();
