'use strict';
const $ = (selector) => document.querySelector(selector);
const main = $('main');
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const money = (cents) =>
  (cents / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
  });
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"><use href="/icons.svg#${name}"/></svg>`;
const visual = (p) => `<div class="art"><img src="${esc(p.image_url)}" alt="${esc(p.name)}"></div>`;
let user = null,
  cart = null,
  timer;
async function api(route, method = 'GET', data) {
  const res = await fetch('/api/' + route, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const payload = await res.json();
  if (!res.ok)
    throw Object.assign(new Error(payload.error || 'Request failed.'), { status: res.status });
  return payload;
}
function toast(message, error = false) {
  const box = $('#toast');
  box.classList.toggle('error', error);
  box.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => (box.textContent = ''), 4000);
}
function showError(error) {
  main.innerHTML = `<section class="empty stack"><h2>${esc(error.message)}</h2><a href="/" class="btn secondary">Return to store</a></section>`;
}
function loginUrl() {
  return '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
}
function header() {
  $('nav').innerHTML = `<a class="brand row" href="/">${icon('notebook-pen', 27)}Paper Trail</a>
 <div class="navlinks row"><a class="btn" href="/">Store</a>
 <a class="btn" href="/orders.html">Orders</a>
 <a class="btn primary" href="/cart.html">${icon('shopping-bag')} Cart <span id="badge" aria-live="polite">${cart?.itemCount ?? 0}</span></a></div>
 <div class="account row">${user ? `<b>${esc(user.name)}</b><button id="logout">${icon('log-out', 17)} Logout</button>` : `<a class="btn" href="/login.html">Login</a><a class="btn secondary" href="/register.html">Register</a>`}</div>`;
  if (user)
    $('#logout').onclick = () =>
      run($('#logout'), async () => {
        await api('auth/logout', 'POST', {});
        location.replace('/');
      });
}
async function run(button, fn) {
  if (button?.disabled) return;
  if (button) button.disabled = true;
  try {
    await fn();
  } catch (error) {
    if (error.status === 401 && user) {
      location.replace(loginUrl());
      return;
    }
    toast(error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
}
async function init(render, privatePage = false) {
  try {
    try {
      user = (await api('auth/me')).user;
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    if (!user && privatePage) {
      location.replace(loginUrl());
      return;
    }
    if (user) cart = await api('cart');
    header();
    await render();
  } catch (error) {
    showError(error);
  }
}
async function addToCart(productId, quantity) {
  if (!user) {
    location.assign('/login.html?next=' + encodeURIComponent('/product.html?id=' + productId));
    return;
  }
  cart = await api('cart', 'POST', { productId, quantity });
  $('#badge').textContent = cart.itemCount;
  toast('Added to cart · ' + cart.itemCount + ' item' + (cart.itemCount === 1 ? '' : 's'));
}
function totals(data, action = '') {
  return `<section class="panel stack summary"><h2>Order summary</h2>
 <div class="row spread"><span>Subtotal</span>${money(data.subtotal_cents)}</div>
 <div class="row spread"><span>Delivery</span>${data.shipping_cents ? money(data.shipping_cents) : 'Free'}</div>
 <div class="row spread grand"><strong>Total</strong><strong>${money(data.total_cents)}</strong></div>${action}</section>`;
}
const emptyCart = `<section class="empty stack"><h2>Your cart is empty</h2><a class="btn primary" href="/">Browse stationery</a></section>`;
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
