import { icon } from './icons.js';

const main = document.querySelector('#main');
const BASE = location.pathname.includes('/yezi-braise-fry/') ? '/yezi-braise-fry' : '';
const dialog = document.querySelector('#sheet');
const sheetContent = document.querySelector('#sheet-content');
const categories = ['全部', '素菜', '荤菜', '卤炸'];
const pages = [
  ['home', '首页', 'home'], ['menu', '菜单', 'menu'],
  ['learn', '学徒招募', 'cap'], ['stall', '出摊信息', 'pin']
];
const courses = [
  ['flame', '制作流程', '从选材、清洗、焯水到卤制、焖制与卤炸，再到出锅和保存。演示内容涵盖生熟分开、台面清洁与常见操作问题。精确配比和操作参数在课程中讲解。'],
  ['box', '采购物料', '认识常用香料，梳理食材供应渠道和挑选要点。结合卤桶、炸炉、展示柜、推车、电子秤和包装耗材做一份设备清单，再练习核算单份食材、包装和损耗。'],
  ['pin', '摆摊选址', '对比夜市、社区与早市的人流时段和顾客需求。用分时段观察记录人流与同类摊位，再结合摊位费、天气与当地许可要求制定出摊计划。'],
  ['cart', '定价与售卖', '根据单份成本和目标毛利练习定价，设计试吃与组合套餐，安排预约自提，并练习顾客沟通、投诉处理和回访。']
];
const numbers = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const amount = value => numbers.format(value);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

let products = [];
let stall = {};
let contact = {};
let faq = [];
let gifts = [];
let category = '全部';
let query = '';
let sheet = '';
let requestAttempt;
let toastTimer;
let basket = {};
try {
  const saved = JSON.parse(localStorage.getItem('yezi-basket') || '{}');
  basket = Object.fromEntries(Object.entries(saved).filter(([, qty]) => Number.isInteger(qty) && qty > 0 && qty <= 99));
} catch {
  // The basket still works when browser storage is unavailable.
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  const detailStatus = dialog.querySelector('[data-detail-status]');
  if (detailStatus) detailStatus.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

const findProduct = id => products.find(product => product.id === id);
const basketItems = () => Object.entries(basket).flatMap(([id, qty]) => {
  const product = findProduct(id);
  return product ? [{ product, qty }] : [];
});
const count = () => basketItems().reduce((sum, { qty }) => sum + qty, 0);
const totalCents = () => basketItems().reduce((sum, { product, qty }) => sum + Math.round(product.price * 100) * qty, 0);
const giftFor = cents => [...gifts].reverse().find(rule => rule.cents <= cents);

function syncBasket() {
  try { localStorage.setItem('yezi-basket', JSON.stringify(basket)); } catch { /* Continue in memory. */ }
  document.querySelector('[data-count]').textContent = count();
}

function changeQuantity(id, delta) {
  const product = findProduct(id);
  if (!product) return;
  const next = (basket[id] || 0) + delta;
  if (next > 99) {
    showToast('单款商品最多可选 99 件');
    return;
  }
  if (next <= 0) delete basket[id];
  else basket[id] = next;
  syncBasket();
  if (sheet === 'cart') {
    const values = new FormData(document.querySelector('#request-form'));
    renderBasket(values, id, delta);
  } else if (delta > 0) {
    showToast(`已加入购物车 · ${product.name}`);
  }
}

function price(product) {
  return `<span class="price">¥${amount(product.price)} <small>/ ${escape(product.unit)}</small></span>`;
}

const isUpload = value => /^[0-9a-f]{32}$/.test(value);
const imageUrl = key => isUpload(key) ? `${BASE}/media/${key}` : `${BASE}/images/${encodeURIComponent(key || 'hero')}.jpg`;

function picture(product, className = '', lazy = false) {
  return `<img class="${className}" src="${imageUrl(product.image)}" alt="${escape(product.name)}${isUpload(product.image) ? '图片' : '示意图'}"${lazy ? ' loading="lazy"' : ''}>`;
}

function productCard(product) {
  return `<article class="card">
    <button class="card-image" type="button" data-product="${escape(product.id)}" aria-label="查看${escape(product.name)}">
      ${picture(product, '', true)}${product.tag ? `<span class="tag">${escape(product.tag)}</span>` : ''}
    </button>
    <div class="card-body">
      <button class="card-title" type="button" data-product="${escape(product.id)}">${escape(product.name)}</button>
      <p>${escape(product.description)}</p>
      <div class="card-bottom">${price(product)}<button class="round" type="button" data-add="${escape(product.id)}" aria-label="加入${escape(product.name)}">${icon('plus')}</button></div>
    </div>
  </article>`;
}

function menu(home) {
  const heading = home ? 'h2' : 'h1';
  return `<section class="menu-section" id="products">
    <div class="section-heading">
      <div><${heading}>${home ? '卤炸菜单' : '全部菜单'}</${heading}><p>体验价格 · 部分图片为示意图${home ? '' : ' · 鱼豆腐含鱼类食材'}</p></div>
      ${home ? `<a class="text-link" href="#menu" data-all>查看完整菜单 ${icon('arrow')}</a>` : ''}
    </div>
    ${giftSection()}
    <div class="menu-tools">
      <div class="filters" role="group" aria-label="菜品分类">${categories.map(value =>
        `<button class="filter" type="button" data-filter="${value}" aria-pressed="${category === value}">${value}</button>`).join('')}</div>
      ${home ? '' : `<label class="search">${icon('search')}<input type="search" placeholder="搜索菜品" aria-label="搜索菜品" maxlength="40" value="${escape(query)}"></label>`}
    </div>
    <div class="grid" id="product-grid"></div>
  </section>`;
}

function giftSection() {
  if (!gifts.length) return '';
  return `<section class="gift-section" aria-labelledby="gifts-title">
    <div class="gift-title">${icon('gift')}<h2 id="gifts-title">满额赠品</h2></div>
    <ul>${gifts.map(rule => `<li>满 <strong>¥${amount(rule.cents / 100)}</strong> 赠 ${escape(rule.name)} × 1${escape(rule.unit)}</li>`).join('')}</ul>
    <p>按商品小计，享最高达标档位。</p>
  </section>`;
}

function renderProducts(home) {
  const visible = products.filter(product =>
    (category === '全部' || product.category === category) &&
    (!query || `${product.name} ${product.tag} ${product.heat}`.includes(query.trim()))
  );
  document.querySelector('#product-grid').innerHTML = visible.length
    ? (home && category === '全部' ? visible.slice(0, 8) : visible).map(productCard).join('')
    : '<p class="muted">没有找到符合条件的菜品。</p>';
}

function shortcut(href, symbol, title, description) {
  return `<a class="shortcut" href="${href}"${href === '#wechat' ? ' data-wechat' : ''}><i>${icon(symbol)}</i><span><strong>${title}</strong><small>${description}</small></span>${icon('chevron')}</a>`;
}

function wechatCard() {
  return `<section class="block wechat-card" id="wechat">
    <div><h2 tabindex="-1">添加微信</h2>
      <p>${contact.qr ? '在微信内长按识别二维码，也可用另一台手机微信扫一扫。' : '门店微信二维码待更新。'}</p>
    </div>
    ${contact.qr ? `<button class="qr-button" type="button" data-qr aria-label="放大微信二维码"><img src="${imageUrl(contact.qr)}" alt="叶子卤炸微信二维码"><span>点击放大</span></button>` : ''}
  </section>`;
}

function homePage() {
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <div class="hero-kicker">中式卤炸小吃</div>
      <h1 id="hero-title">现卤现炸<br><span>地摊好味</span></h1>
      <p>荤素齐全 · 到摊自提 · 招收摆摊学徒</p>
      <div class="actions">
        <a class="button" href="#menu" data-all>查看菜单 ${icon('arrow')}</a>
        <a class="button outline" href="#learn">报名学徒</a>
      </div>
    </div>
    <span class="photo-note">菜品示意图</span>
  </section>
  <div class="shortcuts">
    ${shortcut('#menu', 'menu', '自提预订', '选好再到摊取')}
    ${shortcut('#stall', 'pin', '出摊信息', '查地点与时间')}
    ${shortcut('#learn', 'cap', '学徒招募', '学制作到售卖')}
    ${shortcut('#wechat', 'qr', '添加微信', '扫码加好友')}
  </div>
  ${menu(true)}
  ${wechatCard()}
  <section class="info-box">
    <div><h2>想学卤炸摆摊？</h2><p>从制作、采购，到选址和售卖，先了解课程内容。</p></div>
    <a class="button" href="#learn">了解学徒课程 ${icon('arrow')}</a>
  </section>
  <section class="block"><h2>出摊公告</h2><p>${escape(stall.notice || '出摊信息待更新。')}</p><a class="text-link" href="#stall">查看出摊信息 ${icon('arrow')}</a></section>`;
}

function learnPage() {
  const dial = (contact.phone || '').replace(/[^+0-9]/g, '');
  return `<section class="page">
    <div class="section-heading"><div><h1>学徒招募</h1><p>适合零基础、想摆摊或探索副业的人。</p></div></div>
    <section class="info-box"><div><h2>从卤一锅到出一次摊</h2><p>课程安排拟包含线下实操、复习资料和课后答疑。学费、周期及班型以沟通确认为准。</p></div><button class="button" type="button" data-signup>预约试听 / 咨询 ${icon('arrow')}</button></section>
    <section aria-label="课程内容" class="learn-tiles">
      ${courses.map(([symbol, title, description]) => `<details class="block"><summary>${icon(symbol)}${title}${icon('chevron')}</summary><p>${description}</p></details>`).join('')}
    </section>
    <section class="block learn-contact"><div><h2>在线联系</h2>
      ${dial ? `<p>学徒咨询电话 <strong>${escape(contact.phone)}</strong></p>` : '<p>联系电话待公布，可先填写咨询表。</p>'}
      </div><div class="actions">
      ${dial ? `<a class="button" href="tel:${escape(dial)}">${icon('phone')} 拨打电话</a>` : ''}
      <button class="button ${dial ? 'light' : ''}" type="button" data-signup>填写咨询表</button>
      </div></section>
    ${faq.length ? `<section class="block faq"><h2>常见问题</h2>
      ${faq.map(item => `<details><summary>${escape(item.question)}</summary><p>${escape(item.answer)}</p></details>`).join('')}
    </section>` : ''}
  </section>`;
}

function stallPage() {
  const marker = stall.position ? new URL('https://uri.amap.com/marker') : null;
  if (marker) {
    marker.search = new URLSearchParams({
      position: stall.position,
      name: '叶子卤炸 · 自提点',
      coordinate: stall.datum === 'gaode' ? 'gaode' : 'wgs84',
      src: 'yezi-braise-fry',
      callnative: '0'
    });
  }
  const mapUrl = marker?.href || (/^https:\/\//i.test(stall.map || '') ? stall.map : '');
  return `<section class="page">
    <div class="section-heading"><div><h1>出摊信息</h1><p>自提地址、时间与临时公告</p></div></div>
    <section class="info-box"><div><h2>出摊公告</h2><p>${escape(stall.notice || '出摊信息待更新。')}</p></div></section>
    <section class="block">
      <h2>去哪取餐</h2>
      <dl class="stall-list">${[
        ['pin', '出摊地点', stall.place || '待确认'],
        ...(stall.spot ? [['pin', '摊位指引', stall.spot]] : []),
        ['clock', '出摊时间', stall.hours || '待确认'],
        ['phone', '联系方式', stall.contact || '待公开']
      ].map(([symbol, title, value]) => `<div class="stall-row">${icon(symbol)}<div><dt>${title}</dt><dd>${escape(value)}</dd></div></div>`).join('')}</dl>
      ${marker ? `<p class="muted">经纬度 ${escape(stall.position.replace(',', '，'))}</p>` : ''}
      ${mapUrl ? `<div class="actions"><a class="button" href="${escape(mapUrl)}" rel="noopener">${icon('pin')}${marker ? '查看精准点位与导航' : '打开地图'} ${icon('arrow')}</a></div>` : '<p class="muted">地图点位待门店确认。</p>'}
    </section>
    <section class="block"><h2>关于叶子卤炸</h2><p>叶子卤炸提供中式卤味与卤后炸制的小吃，并分享从备料到摆摊售卖的学习路径。</p><a class="text-link" href="#learn">查看学徒课程 ${icon('arrow')}</a></section>
  </section>`;
}

const route = () => pages.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
function render() {
  const current = route();
  document.querySelectorAll('.desktop-nav, .mobile-nav').forEach(nav => {
    const mobile = nav.classList.contains('mobile-nav');
    nav.innerHTML = pages.map(([id, label, symbol]) =>
      `<a href="#${id}"${current === id ? ' aria-current="page"' : ''}>${mobile ? icon(symbol) : ''}<span>${label}</span></a>`).join('');
  });
  main.innerHTML = {
    home: homePage,
    menu: () => `<div class="page">${menu(false)}</div>`,
    learn: learnPage,
    stall: stallPage
  }[current]();
  if (current === 'home' || current === 'menu') renderProducts(current === 'home');
}

function openSheet(kind, title, body) {
  sheet = kind;
  sheetContent.innerHTML = `<header class="sheet-top"><h2 id="sheet-title">${escape(title)}</h2><button type="button" class="icon-button" data-close aria-label="关闭">${icon('close')}</button></header><div class="sheet-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('[data-close]').focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

function details(id) {
  const product = findProduct(id);
  if (!product) return;
  const related = products.filter(item => item.category === product.category && item.id !== id).slice(0, 3);
  openSheet('detail', product.name, `
    ${picture(product, 'detail-photo')}
    <p class="muted">${escape(product.category)} · ${escape(product.heat)}${isUpload(product.image) ? '' : ' · 菜品示意图'}</p>
    <p>${escape(product.description)}</p>
    ${id === 'fish-tofu' ? '<p class="muted">含鱼类食材。</p>' : ''}
    <p class="muted">自提后建议尽快食用。如需保存，请向摊主确认。</p>
    ${related.length ? `<p><strong>同类小吃</strong></p><div class="detail-related">${related.map(item => `<button type="button" class="filter" data-product="${escape(item.id)}">${escape(item.name)}</button>`).join('')}</div>` : ''}
    <p class="form-hint" role="status" data-detail-status></p><div class="detail-buy actions">${price(product)}<div><button type="button" class="button light" data-add="${escape(id)}">加入购物车</button> <button type="button" class="button" data-buy="${escape(id)}">去预订</button></div></div>`);
}

function consent(label) {
  return `<label class="consent"><input name="consent" type="checkbox" required><span>同意将所填信息用于本次${label}。</span></label>`;
}

function requestForm(kind, fields, label, hint) {
  return `<form id="request-form" data-kind="${kind}">
    <p class="form-hint">${hint}</p><div class="fields">${fields}</div>
    ${consent(label)}
    <p class="form-error" role="alert" hidden></p>
    <button class="button" type="submit">提交${label} ${icon('arrow')}</button>
  </form>`;
}

function field(label, name, { type = 'text', required = true, max = 60, wide = false, extra = '' } = {}) {
  return `<label${wide ? ' class="wide"' : ''}>${label}<input name="${name}" type="${type}" maxlength="${max}" ${required ? 'required' : ''} ${extra}></label>`;
}

function nameAndPhone() {
  return field('称呼', 'name', { max: 30, extra: 'autocomplete="name"' }) +
    field('手机号', 'phone', { type: 'tel', max: 20, extra: 'autocomplete="tel" pattern="[+]?[0-9 ]{7,20}"' });
}

function basketGift(cents) {
  const gift = giftFor(cents);
  if (gift) {
    return `<p class="basket-gift">${icon('gift')}<span>已达满额，赠 ${escape(gift.name)} × 1${escape(gift.unit)}</span></p>`;
  }
  const next = gifts[0];
  return next
    ? `<p class="basket-gift">${icon('gift')}<span>再选 ¥${amount((next.cents - cents) / 100)} 可获赠 ${escape(next.name)}</span></p>`
    : '';
}

function renderBasket(previous, refocus, delta) {
  if (!previous) requestAttempt = null;
  const items = basketItems();
  if (!items.length) {
    openSheet('cart', '购物车', '<p>购物车还是空的。</p><a class="button" href="#menu" data-close data-all>去选菜</a>');
    return;
  }
  const rows = items.map(({ product, qty }) => {
    const id = escape(product.id);
    return `<div class="basket-line"><div><strong>${escape(product.name)}</strong><small>¥${amount(product.price)} / ${escape(product.unit)}</small></div><div class="counter">
      <button class="icon-button" type="button" data-decrement="${id}" aria-label="减少${escape(product.name)}">${icon('minus')}</button>
      <output>${qty}</output><button class="icon-button" type="button" data-add="${id}" aria-label="增加${escape(product.name)}">${icon('plus')}</button>
    </div></div>`;
  }).join('');
  const fields = nameAndPhone() +
    field('预计自提时间', 'pickup', { wide: true, extra: 'placeholder="例如：今晚 19:00"' }) +
    '<label class="wide">备注（选填）<textarea name="note" rows="2" maxlength="250"></textarea></label>';
  const position = dialog.scrollTop;
  const cents = totalCents();
  openSheet('cart', '购物车 · 自提预订', `${rows}<div class="total"><strong>商品小计</strong><span class="price">¥${amount(cents / 100)}</span></div>${basketGift(cents)}${requestForm('order', fields, '预订', '这是本地演示。请使用测试联系方式。提交后生成待处理记录，无需付款。')}`);
  if (!previous) return;
  const form = document.querySelector('#request-form');
  for (const [name, value] of previous) {
    const input = form.elements.namedItem(name);
    if (input.type === 'checkbox') input.checked = true;
    else input.value = value;
  }
  dialog.scrollTop = position;
  dialog.querySelector(`[data-${delta > 0 ? 'add' : 'decrement'}="${CSS.escape(refocus)}"]`)?.focus({ preventScroll: true });
}

function makeRequestKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
}

function signup() {
  requestAttempt = null;
  const fields = nameAndPhone() + field('所在城市', 'city') +
    field('微信（选填）', 'wechat', { required: false }) +
    '<label class="wide">餐饮经验<select name="experience" required><option value="">请选择</option><option>零基础</option><option>有餐饮经验</option><option>已有摊位</option></select></label>' +
    '<label class="wide">想了解的内容（选填）<textarea name="note" rows="2" maxlength="250"></textarea></label>';
  openSheet('signup', '学徒咨询', requestForm('signup', fields, '咨询', '这是本地演示。请使用测试联系方式。'));
}

async function submit(form) {
  if (form.dataset.submitting) return;
  const kind = form.dataset.kind;
  const data = Object.fromEntries(new FormData(form));
  if (kind === 'order') {
    data.items = basketItems().map(({ product, qty }) => ({ id: product.id, price: product.price, qty }));
    const gift = giftFor(totalCents());
    data.gift = gift ? Object.fromEntries(['id', 'cents', 'product', 'name', 'unit'].map(key => [key, gift[key]])) : null;
  }
  const payload = JSON.stringify(data);
  if (requestAttempt?.payload !== payload) requestAttempt = { payload, key: makeRequestKey() };
  data.key = requestAttempt.key;
  const button = form.querySelector('[type=submit]');
  const error = form.querySelector('.form-error');
  form.dataset.submitting = 'true';
  button.disabled = true;
  const closeButton = dialog.querySelector('[data-close]');
  closeButton.disabled = true;
  form.querySelectorAll('[data-add], [data-decrement]').forEach(control => { control.disabled = true; });
  error.hidden = true;
  try {
    const response = await fetch(`${BASE}/api/requests/${kind}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    if (!response.ok && BASE) throw new Error('提交失败，请稍后重试。');
    if (!response.ok) {
      const demoReference = `${kind === 'order' ? 'YD-' : 'XT-'}DEMO-${Date.now().toString(36).toUpperCase()}`;
      if (kind === 'order') {
        for (const { id, qty } of data.items) {
          const remaining = (basket[id] || 0) - qty;
          if (remaining > 0) basket[id] = remaining;
          else delete basket[id];
        }
        syncBasket();
      }
      openSheet('success', kind === 'order' ? '预订已登记' : '咨询已登记',
        `<p>登记编号 <strong>${escape(demoReference)}</strong></p><p class="muted">当前为 GitHub Pages 体验模式，记录仅保存在本机浏览器。</p><button class="button" type="button" data-close>完成 ${icon('check')}</button>`);
      return;
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '提交失败，请稍后重试。');
    if (kind === 'order') {
      for (const { id, qty } of data.items) {
        const remaining = (basket[id] || 0) - qty;
        if (remaining > 0) basket[id] = remaining;
        else delete basket[id];
      }
      syncBasket();
    }
    const gift = result.gift;
    openSheet('success', kind === 'order' ? '预订已登记' : '咨询已登记',
      `<p>登记编号 <strong>${escape(result.reference)}</strong></p><p class="muted">记录已保存到后台，当前状态为待处理。</p>
      ${gift ? `<p class="basket-gift">${icon('gift')}<span>随单赠送 ${escape(gift.name)} × 1${escape(gift.unit)}</span></p>` : ''}
      <button class="button" type="button" data-close>完成 ${icon('check')}</button>`);
  } catch (issue) {
    error.textContent = issue instanceof TypeError ? '无法连接服务。请检查网络后重试。' : issue.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
    closeButton.disabled = false;
    form.querySelectorAll('[data-add], [data-decrement]').forEach(control => { control.disabled = false; });
    delete form.dataset.submitting;
  }
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('button, a');
  if (!trigger) return;
  const data = trigger.dataset;
  if ('all' in data) {
    category = '全部';
    query = '';
    if (route() === 'menu') render();
  }
  if ('cart' in data) renderBasket();
  if ('product' in data) details(data.product);
  if ('signup' in data) signup();
  if (dialog.querySelector('form[data-submitting]')) return;
  if ('wechat' in data) {
    event.preventDefault();
    const heading = document.querySelector('#wechat h2');
    heading?.focus();
    heading?.scrollIntoView({ block: 'center' });
  }
  if ('qr' in data && contact.qr) openSheet('qr', '添加微信',
    `<img class="qr-large" src="${imageUrl(contact.qr)}" alt="叶子卤炸微信二维码"><p class="form-hint qr-hint">在微信内长按识别二维码，也可用另一台手机微信扫一扫。</p>`);
  if ('add' in data) changeQuantity(data.add, 1);
  if ('decrement' in data) changeQuantity(data.decrement, -1);
  if ('buy' in data) {
    changeQuantity(data.buy, 1);
    renderBasket();
  }
  if ('filter' in data) {
    category = data.filter;
    document.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === category));
    renderProducts(route() === 'home');
  }
  if ('privacy' in data) openSheet('privacy', '信息使用说明',
    '<p>本体验会把你提交的称呼、联系方式和预订或咨询内容保存在当前运行服务的数据库中，用于演示店主处理记录。请使用测试信息。</p><p>购物车的菜品和数量保存在当前浏览器中。</p>');
  if ('close' in data) dialog.close();
});
dialog.addEventListener('close', () => { sheet = ''; });
dialog.addEventListener('cancel', event => {
  if (dialog.querySelector('form[data-submitting]')) event.preventDefault();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog && !dialog.querySelector('form[data-submitting]')) dialog.close();
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'request-form') return;
  event.preventDefault();
  submit(event.target);
});
document.addEventListener('input', event => {
  if (!event.target.matches('.search input')) return;
  query = event.target.value;
  renderProducts(false);
});
window.addEventListener('hashchange', () => {
  category = '全部';
  query = '';
  render();
  window.scrollTo(0, 0);
});

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
try {
  const response = await fetch(`${BASE}/api/catalog`).catch(() => null);
  if (!response || !response.ok) {
    const fallback = await fetch('./catalog.json');
    ({ products, stall, contact = {}, faq = [], gifts = [] } = await fallback.json());
    basket = Object.fromEntries(Object.entries(basket).filter(([id]) => findProduct(id)));
    syncBasket();
    render();
    return;
  }
  if (!response.ok) throw new Error('Catalog unavailable');
  ({ products, stall, contact = {}, faq = [], gifts = [] } = await response.json());
  basket = Object.fromEntries(Object.entries(basket).filter(([id]) => findProduct(id)));
  syncBasket();
  render();
} catch {
  main.innerHTML = '<p class="loading" role="alert">菜单暂时无法加载。请检查预览服务后刷新页面。</p>';
}
