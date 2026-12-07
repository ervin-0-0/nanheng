/* =========================================================
   從 Google 試算表讀「常改的內容」
   ─ 結紮場次、等家的孩子、愛媽互助、每月收支（財務公開頁） ─
   （「最新消息」2026-11-16 起改看社群；「所需物資」2026-11-17 起不讀——公開列物資需求等於募物資，協會沒有勸募許可）

   設定方式：
   1. 試算表右上角「共用」→ 一般存取權改成「知道連結的任何人」＝檢視者。
   2. 把試算表網址裡 /d/ 和 /edit 中間那一長串，貼到下面的 SHEET_ID。
   讀不到（沒填 ID、沒網路、表格是空的）時，網頁會保留原本寫好的內容。
   試算表裡「顯示」填「否」的那一列不會出現在網站上（可以拿來放範例或暫存）。
   ========================================================= */
(() => {
  const SHEET_ID = '';
  const TABS = { sessions: '結紮場次', pets: '等家的孩子', help: '互助看板', aima: '互助設定', finance: '每月收支' };
  const FB_PAGE = 'https://www.facebook.com/nanhengpaws';
  const FB_MSG = 'https://m.me/61597298481058';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const helpers = window.Nanheng || { breakText() {}, initCarousel() {} };

  /* ---------- 讀資料 ---------- */
  const parseCSV = (text) => {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i += 1;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };

  // 第一列是欄位名稱；「顯示」填「否」的列略過；整列空白也略過
  const toObjects = (rows) => {
    const [head = [], ...body] = rows;
    const keys = head.map((h) => h.trim());
    return body
      .map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])))
      .filter((o) => Object.values(o).some(Boolean) && o['顯示'] !== '否');
  };

  const loadTab = async (name) => {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(name)}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      return toObjects(parseCSV(await res.text()));
    } finally {
      clearTimeout(timer);
    }
  };

  /* ---------- 小工具 ---------- */
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const svg = (markup, viewBox, label) => {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', viewBox);
    if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); }
    else s.setAttribute('aria-hidden', 'true');
    s.innerHTML = markup;           // 只放網站自己寫的插畫，不放試算表的文字
    return s;
  };
  const yes = (v) => /^(是|有|已|y|yes|v|✓|✔|o)/i.test(v || '');

  // 日期：2026/12/6、2026-12-06、115/12/6（民國年）、12/6/2026 都可以
  const parseDate = (s) => {
    const t = (s || '').trim();
    let m = t.match(/^(\d{3,4})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})/);
    if (m) {
      const y = Number(m[1]) < 1911 ? Number(m[1]) + 1911 : Number(m[1]);
      return new Date(y, Number(m[2]) - 1, Number(m[3]));
    }
    m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
    return null;
  };
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  const pad = (n) => String(n).padStart(2, '0');

  // 照片：Google 雲端硬碟的分享連結會換成可以直接顯示的網址；其他只接受 https 或網站裡的照片
  const imageUrl = (u) => {
    const t = (u || '').trim();
    const m = t.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&(?:amp;)?)?id=|thumbnail\?id=)([\w-]{20,})/);
    if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000`;
    if (/^https:\/\/\S+$/.test(t)) return t;
    if (/^assets\/photos\/[\w.-]+$/.test(t)) return t;
    return '';
  };
  const safeLink = (u) => (/^https:\/\/\S+$/.test((u || '').trim()) ? u.trim() : '');

  /* ---------- 插畫（沒有照片時用） ---------- */
  const ART = {
    dog: '<use href="#dog" x="56" y="22" width="92" height="82" style="--fur:#E0CFAE;--ear:#8A5A3B;--collar:#E0503C"/>',
    cat: '<use href="#cat" x="72" y="14" width="64" height="84" style="--fur:#EE8A2B;--stripe:#B5452D"/>',
    rescue: '<use href="#dog-lie" x="34" y="44" width="132" height="67" style="--fur:#B5452D;--ear:#1F1B1A;--k:#F3E7CF;--collar:#F6C445"/><use href="#heart" x="150" y="20" width="22" height="19" fill="#E0503C"/>',
    tnr: '<use href="#cage-b" x="46" y="14" width="108" height="81"/><use href="#cat" x="76" y="26" width="48" height="63" style="--fur:#EE8A2B;--stripe:#B5452D"/><use href="#cage-f" x="46" y="14" width="108" height="81"/>',
    adopt: '<use href="#cat" x="44" y="22" width="56" height="74" style="--fur:#FFFDF8;--patch:#EE8A2B"/><use href="#dog" x="96" y="30" width="76" height="68" style="--fur:#E0CFAE;--ear:#8A5A3B;--collar:#3A8DC9"/>',
    other: '<use href="#heart" x="76" y="30" width="48" height="42" fill="#E0503C"/><use href="#paw" x="40" y="64" width="22" height="22" fill="#F5A6BE"/><use href="#paw" x="140" y="22" width="18" height="18" fill="#F5A6BE"/>',
  };

  /* ---------- 結紮場次（只顯示今天以後的，最多 4 場） ---------- */
  const renderSessions = (rows) => {
    const box = document.getElementById('tnr-sessions');
    if (!box) return;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const list = rows
      .map((o) => ({ ...o, date: parseDate(o['日期']) }))
      .filter((o) => o.date && o.date >= today && o['地點'])
      .sort((a, b) => a.date - b.date)
      .slice(0, 4);
    if (!list.length) return;
    const ul = box.querySelector('.session-list');
    ul.replaceChildren(...list.map((o) => {
      const li = el('li', 'session');
      const badge = el('span', 'session-date');
      badge.append(el('b', 'en', `${o.date.getMonth() + 1}/${o.date.getDate()}`), el('small', '', `週${WEEK[o.date.getDay()]}`));
      const body = el('span', 'session-body');
      body.append(el('strong', '', o['地點']));
      const meta = [o['時間'], o['名額'] && `名額 ${o['名額'].replace(/^名額\s*/, '')}`].filter(Boolean).join('・');
      if (meta) body.append(el('span', 'session-meta', meta));
      if (o['備註']) body.append(el('span', 'session-note', o['備註']));
      li.append(badge, body);
      return li;
    }));
    box.hidden = false;
    helpers.breakText([box]);
  };

  /* ---------- 等家的孩子 ---------- */
  const renderPets = (rows) => {
    const box = document.getElementById('pets');
    const list = rows.filter((o) => o['名字']);
    if (!box || !list.length) return;
    const ul = box.querySelector('.pet-list');
    ul.replaceChildren(...list.map((o) => {
      const isCat = /貓/.test(o['種類']);
      const sex = /母/.test(o['性別']) ? 'female' : /公/.test(o['性別']) ? 'male' : '';
      const li = el('li', 'pet-card');
      const photo = el('div', `pet-photo pet-photo--${isCat ? 'cat' : 'dog'}`);
      const src = imageUrl(o['照片']);
      if (src) {
        const img = el('img');
        img.src = src; img.alt = `${o['名字']}的照片`; img.loading = 'lazy'; img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => img.replaceWith(svg(ART[isCat ? 'cat' : 'dog'], '0 0 200 120')));
        photo.append(img);
      } else {
        photo.append(svg(ART[isCat ? 'cat' : 'dog'], '0 0 200 120', isCat ? '貓咪插畫' : '狗狗插畫'));
      }
      const info = el('div', 'pet-info');
      const name = el('h4', 'pet-name', o['名字']);
      if (sex) {
        const badge = el('span', `pet-sex pet-sex--${sex}`);
        badge.setAttribute('aria-label', sex === 'female' ? '母' : '公');
        badge.append(svg(`<use href="#${sex}"/>`, '0 0 24 24'));
        name.append(badge);
      }
      info.append(name);
      const meta = [o['種類'], o['年紀']].filter(Boolean).join('・');
      if (meta) info.append(el('p', 'pet-meta', meta));
      if (o['個性']) info.append(el('p', 'pet-trait', o['個性']));
      const health = [['已結紮', '已結紮'], ['疫苗', '已打疫苗'], ['晶片', '有晶片']].filter(([k]) => yes(o[k]));
      if (health.length) {
        const hl = el('ul', 'pet-health');
        health.forEach(([, label]) => hl.append(el('li', '', label)));
        info.append(hl);
      }
      const btn = el('a', 'btn pet-btn', '私訊認識牠 ');
      btn.href = FB_MSG; btn.target = '_blank'; btn.rel = 'noopener';
      const arrow = el('span', 'btn-arrow');
      arrow.append(svg('<use href="#chev"/>', '0 0 12 12'));
      btn.append(arrow);
      info.append(btn);
      li.append(photo, info);
      return li;
    }));
    box.hidden = false;
    helpers.breakText([box]);
  };

  /* ---------- 愛媽 LINE 社群 ---------- */
  // 網址可以寫在 index.html 的 #line-join data-url，或試算表「互助設定」的「LINE社群網址」；只接受 LINE 的網址
  let lineUrl = '';
  const validLine = (u) => {
    const t = (u || '').trim();
    return /^https:\/\/(line\.me|lin\.ee)\/\S+$/.test(t) ? t : '';
  };
  const chev = () => svg('<use href="#chev"/>', '0 0 12 12');
  const pointToLine = (a, text) => {
    a.href = lineUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    const arrow = a.querySelector('.btn-arrow');
    if (arrow) a.replaceChildren(`${text} `, arrow);
    else a.replaceChildren(`${text} `, chev());
  };
  const loadQR = () => new Promise((resolve, reject) => {
    if (window.qrcode) { resolve(window.qrcode); return; }
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
    sc.onload = () => resolve(window.qrcode);
    sc.onerror = reject;
    document.head.append(sc);
  });
  const setupLine = (u) => {
    const url = validLine(u);
    const card = document.getElementById('line-join');
    if (!url || !card) return;
    lineUrl = url;
    card.querySelector('.line-btn').href = url;
    card.hidden = false;
    // 互助看板的「我可以幫忙」、沒有需求時的按鈕，都改成到社群
    document.querySelectorAll('#help-list .text-link').forEach((a) => pointToLine(a, '到 LINE 社群回覆'));
    const emptyText = document.querySelector('.help-empty-text');
    const emptyBtn = document.querySelector('.help-empty-btn');
    if (emptyText) { emptyText.replaceChildren('需要人手代餵、借誘捕籠、載去看醫生嗎？', el('br'), '到 LINE 社群發問，附近的愛媽、愛爸會幫忙。'); emptyText.classList.remove('seg'); }
    if (emptyBtn) { pointToLine(emptyBtn, '到 LINE 社群發問'); emptyBtn.classList.add('is-line'); }
    helpers.breakText([card, document.getElementById('help-empty')].filter(Boolean));
    // 電腦版加 QR code，用手機掃描加入
    const qrBox = card.querySelector('.line-qr');
    if (qrBox && window.matchMedia('(min-width: 1001px)').matches) {
      loadQR().then((qrcode) => {
        const qr = qrcode(0, 'M');
        qr.addData(url);
        qr.make();
        qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        qrBox.append(el('span', '', '手機掃描加入'));
      }).catch(() => {});
    }
  };

  /* ---------- 愛媽互助網：互助看板 ---------- */
  // 只放人力互助；提到錢的列不顯示（協會還沒有勸募許可）
  const HELP_ICON = {
    代餵: '<use href="#bowl" x="4" y="26" width="40" height="20"/><use href="#paw" x="14" y="2" width="20" height="20" fill="#EE8A2B"/>',
    借籠: '<use href="#cage-b" x="0" y="6" width="48" height="36"/><use href="#cat" x="14" y="9" width="20" height="26" style="--fur:#EE8A2B;--stripe:#B5452D"/><use href="#cage-f" x="0" y="6" width="48" height="36"/>',
    載送: '<use href="#truck" x="-2" y="10" width="52" height="30"/>',
    其他: '<use href="#heart" x="8" y="8" width="32" height="28" fill="#E0503C"/>',
  };
  const MONEY = /捐款|匯款|轉帳|現金|募款|募集|捐錢|贊助/;
  const renderHelp = (rows) => {
    const listEl = document.getElementById('help-list');
    const empty = document.getElementById('help-empty');
    const items = rows
      .filter((o) => o['需要什麼'] && !MONEY.test(o['需要什麼']))
      .map((o) => ({ ...o, date: parseDate(o['日期']) }))
      .sort((a, b) => (b.date || 0) - (a.date || 0))
      .slice(0, 6);
    if (!listEl || !items.length) return;
    listEl.replaceChildren(...items.map((o) => {
      const type = HELP_ICON[o['類型']] ? o['類型'] : '其他';
      const li = el('li', 'help-card');
      const icon = el('div', 'help-icon');
      icon.append(svg(HELP_ICON[type], '0 0 48 48'));
      const body = el('div', 'help-body');
      const tags = el('div', 'help-tags');
      if (o['地區']) tags.append(el('span', '', o['地區']));
      tags.append(el('span', 'help-type', type));
      body.append(tags, el('p', 'help-need', o['需要什麼']));
      const when = o['期間'] || (o.date ? `${o.date.getMonth() + 1}/${o.date.getDate()} 公告` : '');
      if (when) body.append(el('p', 'help-when', when));
      const a = el('a', 'text-link', '我可以幫忙 ');
      a.href = 'tel:0977755973';
      a.append(chev());
      if (lineUrl) pointToLine(a, '到 LINE 社群回覆');
      body.append(a);
      li.append(icon, body);
      return li;
    }));
    listEl.hidden = false;
    if (empty) empty.hidden = true;
    helpers.breakText([listEl]);
  };

  /* ---------- 愛媽互助網：登記表網址、誘捕籠借用說明 ---------- */
  const renderAimaSettings = (rows) => {
    const conf = Object.fromEntries(rows.map((o) => [o['項目'], o['內容']]));
    if (conf['LINE社群網址']) setupLine(conf['LINE社群網址']);
    const form = safeLink(conf['登記表網址']);
    const join = document.querySelector('#aima-join [data-role="join"]');
    if (form && join) {
      join.href = form;
      join.target = '_blank';
      join.rel = 'noopener';
      join.replaceChildren('填寫登記表 ', join.querySelector('svg') || '');
    }
    const trap = document.getElementById('aima-trap');
    if (trap && conf['誘捕籠借用說明']) {
      const p = trap.querySelector('p');
      p.textContent = conf['誘捕籠借用說明'];
      p.classList.remove('seg');
      helpers.breakText([trap]);
    }
  };

  /* ---------- 財務公開：每月收支 ---------- */
  // 試算表「每月收支」一列一筆：月份｜收支（收入／支出）｜項目｜金額｜成果｜說明｜顯示
  // 例：2026/11｜支出｜結紮｜8000｜12 隻完成結紮｜甲仙場次。
  // 「成果」寫這筆錢換到什麼（幾隻、幾公斤），網站會特別標出來；說明不要寫捐款人的名字。
  const FIN_ICON = [
    [/結紮|絕育/, '<use href="#cage-b" x="0" y="5" width="40" height="30"/><use href="#cat" x="12" y="8" width="16" height="21" style="--fur:#EE8A2B;--stripe:#B5452D"/><use href="#cage-f" x="0" y="5" width="40" height="30"/>'],
    [/醫|藥|診|疫苗|手術/, '<use href="#med" x="2" y="5" width="36" height="28.8"/>'],
    [/飼料|糧|罐頭|食/, '<use href="#bowl" x="2" y="18" width="36" height="18"/><use href="#paw" x="12" y="1" width="16" height="16" fill="#EE8A2B"/>'],
    [/交通|油|車|運/, '<use href="#truck" x="0" y="9" width="40" height="23"/>'],
    [/狗園|場地|水電|租|修|設備|用品/, '<use href="#doghouse" x="2" y="3" width="36" height="31.5"/>'],
    [/捐/, '<use href="#heart" x="6" y="7" width="28" height="24.5" fill="#E0503C"/>'],
    [/義賣|販售|銷售/, '<use href="#bag" x="9" y="3" width="22" height="28"/>'],
    [/補助|政府/, '<use href="#office" x="4" y="3" width="32" height="29.3"/>'],
  ];
  const FIN_OTHER = '<use href="#paw" x="8" y="8" width="24" height="24" fill="#F5A6BE"/>';
  const finIcon = (name) => (FIN_ICON.find(([re]) => re.test(name)) || [null, FIN_OTHER])[1];

  // 月份：2026/11、2026-11、2026年11月、115/11（民國年）；試算表把它變成日期（11/1/2026）也可以
  const parseMonth = (s) => {
    const t = (s || '').trim();
    let m = t.match(/^(\d{3,4})\s*[\/\-.年]\s*(\d{1,2})/);
    let y; let mo;
    if (m) { y = Number(m[1]); mo = Number(m[2]); }
    else if ((m = t.match(/^(\d{1,2})\/\d{1,2}\/(\d{4})/))) { y = Number(m[2]); mo = Number(m[1]); }
    else return null;
    if (y < 1911) y += 1911;
    return mo >= 1 && mo <= 12 ? { y, m: mo } : null;
  };
  const money = (s) => (/\d/.test(s || '') ? Number(String(s).replace(/[^\d.-]/g, '')) : NaN);
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const yuan = (n) => {
    const b = el('b', 'en', `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`);
    const frag = document.createDocumentFragment();
    frag.append(b, el('small', '', '元'));
    return frag;
  };

  const renderFinance = (rows) => {
    const box = document.getElementById('fin-data');
    if (!box) return;
    const items = rows
      .map((o) => ({
        when: parseMonth(o['月份']),
        dir: /^收/.test(o['收支']) ? 'in' : /^支/.test(o['收支']) ? 'out' : '',
        cat: o['項目'] || '其他',
        amt: money(o['金額']),
        result: o['成果'] || '',
        note: o['說明'] || '',
      }))
      .filter((o) => o.when && o.dir && Number.isFinite(o.amt));
    if (!items.length) return;

    const total = (list, dir) => list.filter((o) => o.dir === dir).reduce((a, o) => a + o.amt, 0);

    const fillBars = (list, dir) => {
      const fig = box.querySelector(`.fin-bars--${dir}`);
      const byCat = new Map();
      list.filter((o) => o.dir === dir).forEach((o) => byCat.set(o.cat, (byCat.get(o.cat) || 0) + o.amt));
      const cats = [...byCat].sort((a, b) => b[1] - a[1]);
      const sum = cats.reduce((a, [, v]) => a + v, 0);
      const max = cats.length ? cats[0][1] : 0;
      fig.hidden = !cats.length;
      fig.querySelector('ul').replaceChildren(...cats.map(([cat, v]) => {
        const li = el('li', 'fin-bar-row');
        const ico = el('span', 'fin-ico');
        ico.append(svg(finIcon(cat), '0 0 40 40'));
        const num = el('span', 'fin-bar-num', `${fmt(v)} 元`);
        if (sum > 0) num.append(el('small', '', `${Math.round((v / sum) * 100)}%`));
        const track = el('span', 'fin-bar-track');
        const bar = el('span', 'fin-bar');
        bar.style.width = `${max > 0 && v > 0 ? Math.max((v / max) * 100, 2) : 0}%`;
        track.append(bar);
        li.append(ico, el('span', 'fin-bar-name', cat), num, track);
        return li;
      }));
    };

    const monthCard = (list, m, open) => {
      const d = el('details', 'fin-month');
      d.open = open;
      const s = el('summary');
      const date = el('span', 'fin-m-date');
      date.append(el('b', 'en', String(m)), ' 月');
      s.append(date);
      [['in', '收入'], ['out', '支出']].forEach(([dir, label]) => {
        const amt = el('span', `fin-m-amt fin-m-amt--${dir}`, `${label} `);
        amt.append(yuan(total(list, dir)));
        s.append(amt);
      });
      const body = el('div', 'fin-m-body');
      [['in', '收入'], ['out', '支出']].forEach(([dir, label]) => {
        const part = list.filter((o) => o.dir === dir);
        if (!part.length) return;
        const col = el('div', `fin-m-col fin-m-col--${dir}`);
        const ul = el('ul');
        part.forEach((o) => {
          const li = el('li');
          li.append(el('span', 'fin-m-cat', o.cat), el('span', 'fin-m-num', `${fmt(o.amt)} 元`));
          if (o.result) {
            const r = el('span', 'fin-m-result');
            r.append(svg('<use href="#paw" fill="currentColor"/>', '0 0 40 40'), o.result);
            li.append(r);
          }
          if (o.note) li.append(el('small', 'fin-m-note', o.note));
          ul.append(li);
        });
        col.append(el('h4', '', label), ul);
        body.append(col);
      });
      d.append(s, body);
      return d;
    };

    const show = (year) => {
      const list = items.filter((o) => o.when.y === year);
      const months = [...new Set(list.map((o) => o.when.m))].sort((a, b) => b - a);
      const first = months[months.length - 1];
      const last = months[0];
      const range = box.closest('section').querySelector('.fin-range');
      if (range) {
        range.textContent = first === last ? `${year} 年 ${last} 月` : `${year} 年 ${first} 月到 ${last} 月`;
        range.hidden = false;
      }
      box.querySelector('.fin-sum-title').textContent = `${year} 年合計`;
      const tin = total(list, 'in');
      const tout = total(list, 'out');
      [['in', tin], ['out', tout], ['net', tin - tout]].forEach(([k, v]) => {
        box.querySelector(`[data-sum="${k}"]`).replaceChildren(yuan(v));
      });
      fillBars(list, 'out');
      fillBars(list, 'in');
      box.querySelector('.fin-months').replaceChildren(...months.map((m, i) => monthCard(list.filter((o) => o.when.m === m), m, i === 0)));
      helpers.breakText([box]);
    };

    const years = [...new Set(items.map((o) => o.when.y))].sort((a, b) => b - a);
    const yearBox = box.querySelector('.fin-years');
    if (years.length > 1) {
      yearBox.replaceChildren(...years.map((y, i) => {
        const b = el('button', 'fin-year', `${y} 年`);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(i === 0));
        b.addEventListener('click', () => {
          yearBox.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          show(y);
        });
        return b;
      }));
      yearBox.hidden = false;
    }
    show(years[0]);
    const empty = document.getElementById('fin-empty');
    if (empty) empty.hidden = true;
    box.hidden = false;
  };

  /* ---------- 全部一起 ---------- */
  const renderAll = (data) => {
    const run = (fn, rows) => { try { if (rows && rows.length) fn(rows); } catch (e) { /* 單一區塊出錯不影響其他 */ } };
    run(renderSessions, data.sessions);
    run(renderPets, data.pets);
    run(renderHelp, data.help);
    run(renderAimaSettings, data.aima);
    run(renderFinance, data.finance);
  };

  // 拆頁後每頁只有部分區塊，只抓這一頁用得到的分頁
  const TARGETS = { sessions: '#tnr-sessions', pets: '#pets', help: '#help-list', aima: '#aima', finance: '#fin-data' };
  const load = async () => {
    const keys = Object.keys(TABS).filter((k) => document.querySelector(TARGETS[k]));
    const results = await Promise.allSettled(keys.map((k) => loadTab(TABS[k])));
    const data = {};
    results.forEach((r, i) => { if (r.status === 'fulfilled') data[keys[i]] = r.value; });
    renderAll(data);
    return data;
  };

  setupLine((document.getElementById('line-join') || {}).dataset?.url);

  window.NanhengSheet = { renderAll, parseCSV, toObjects, parseDate, imageUrl, setupLine };
  if (SHEET_ID) load();
})();
