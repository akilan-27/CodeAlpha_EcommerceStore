import { test, before, after } from 'node:test';
import { numberId, textField } from '../server/middleware/errorHandler.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { openDatabase } from '../server/db/database.js';
import { seed, demoUsers } from '../server/db/seed.js';
import { createApp } from '../server/app.js';

const directory = mkdtempSync(join(tmpdir(), 'paper-tests-'));
const file = join(directory, 'sandbox.sqlite');
const shipping = {
  shippingName: 'Sample User',
  shippingAddress: '12 Test Road',
  shippingCity: 'Chennai',
  shippingPostalCode: '600001',
};
let server, base, db;
before(async () => {
  process.env.NODE_ENV = 'test';
  db = openDatabase(file);
  seed(db);
  server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  if (server) {
    server.close();
    await once(server, 'close');
  }
  db?.close();
  rmSync(directory, { recursive: true, force: true });
});
function client() {
  let cookie = '';
  async function request(path, method = 'GET', body, status = 200) {
    const response = await fetch(base + '/api/' + path, {
      method,
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, status, `${method} ${path} ${JSON.stringify(data)}`);
    const set = response.headers.get('set-cookie');
    if (set) {
      assert.match(set, /HttpOnly/i);
      assert.match(set, /SameSite=Lax/i);
      cookie = set.split(';')[0];
    }
    return data;
  }
  request.cookie = () => cookie;
  request.login = (i) => request('auth/login', 'POST', demoUsers[i]);
  return request;
}

test('schema, repeatable seeding and bcrypt hashes on disk', () => {
  assert.ok(existsSync(file));
  assert.deepEqual(seed(db), { products: 12, categories: 4, users: 2 });
  const hash = db
    .prepare('SELECT password_hash FROM users WHERE email=?')
    .pluck()
    .get(demoUsers[0].email);
  assert.ok(bcrypt.getRounds(hash) >= 10);
  assert.ok(bcrypt.compareSync(demoUsers[0].password, hash));
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});
test('all seven HTML documents, scripts, fonts and product images return 200', async () => {
  for (const page of ['index', 'product', 'cart', 'checkout', 'orders', 'login', 'register']) {
    const res = await fetch(base + '/' + page + '.html');
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-security-policy'));
    const html = await res.text();
    assert.match(html, /<main/);
    for (const [, asset] of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)) {
      const file = await fetch(base + asset);
      assert.equal(file.status, 200, asset);
      await file.arrayBuffer();
    }
  }
  for (const path of [
    '/',
    '/sans.woff2',
    '/serif.woff2',
    '/icons.svg',
    ...db.prepare('SELECT image_url FROM products').pluck().all(),
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
    assert.ok((await res.arrayBuffer()).byteLength > 0);
  }
  assert.equal((await fetch(base + '/.env')).status, 404);
});
test('register, reject duplicate email, log out, reject revoked token, log in again', async () => {
  const c = client();
  const account = {
    name: 'Test shopper',
    email: 'Test@EXAMPLE.COM',
    password: 'sample-check-2027',
  };
  await c('auth/register', 'POST', { ...account, email: 'bad' }, 400);
  await c('auth/register', 'POST', { ...account, password: 'short' }, 400);
  const { user } = await c('auth/register', 'POST', account, 201);
  assert.equal(user.email, 'test@example.com');
  assert.ok(!('password_hash' in user));
  assert.equal((await c('auth/me')).user.id, user.id);
  await c('auth/register', 'POST', { ...account, email: 'test@example.com' }, 409);
  const cookie = c.cookie();
  assert.equal(cookie.split('.').length, 3);
  await c('auth/logout', 'POST', {});
  assert.equal((await fetch(base + '/api/auth/me', { headers: { Cookie: cookie } })).status, 401);
  await c('auth/login', 'POST', { ...account, password: 'wrong-password' }, 401);
  assert.deepEqual((await c('auth/login', 'POST', account)).user, user);
});
test('catalogue lookup, combined search, sorting and pagination', async () => {
  const c = client();
  const first = await c('products?limit=4&page=1&sort=price_asc');
  const second = await c('products?limit=4&page=2&sort=price_asc');
  assert.equal(first.pages, 3);
  assert.equal(new Set([...first.products, ...second.products].map((p) => p.id)).size, 8);
  assert.ok(first.products.at(-1).price_cents <= second.products[0].price_cents);
  const desc = await c('products?sort=price_desc');
  assert.ok(desc.products[0].price_cents > desc.products.at(-1).price_cents);
  assert.equal((await c('products?sort=newest')).products[0].id, 12);
  const list = await c('products?search=field&category=Notebooks');
  assert.equal(list.total, 1);
  assert.deepEqual((await c('products/1')).product, list.products[0]);
  assert.equal((await c('products?search=nonexistent')).total, 0);
  await c('products?sort=bad', 'GET', undefined, 400);
  await c('products/1e1', 'GET', undefined, 400);
  await c('products?search=a&search=b', 'GET', undefined, 400);
  await c('products?limit=0', 'GET', undefined, 400);
  await c('products/999', 'GET', undefined, 404);
});
test('private endpoints reject guests and the API rejects cross-site writes', async () => {
  const c = client();
  for (const [path, method] of [
    ['auth/me', 'GET'],
    ['auth/logout', 'POST'],
    ['orders', 'GET'],
    ['orders/1', 'GET'],
    ['orders', 'POST'],
    ['cart', 'GET'],
    ['cart', 'POST'],
    ['cart/1', 'PATCH'],
    ['cart/1', 'DELETE'],
  ]) {
    await c(path, method, method === 'GET' ? undefined : {}, 401);
  }
  const res = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'https://example.org', 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(res.status, 403);
});
test('cart increment, inventory cap, persistence, zero quantity and removal', async () => {
  const c = client();
  await c.login(0);
  const add = (quantity) => c('cart', 'POST', { productId: 2, quantity });
  await add(1);
  assert.equal((await add(2)).itemCount, 3);
  await c('cart', 'POST', { productId: 2, quantity: 23 }, 409);
  await c('cart/2', 'PATCH', { quantity: 1.5 }, 400);
  await c('cart/2', 'PATCH', { quantity: 100 }, 409);
  await c('auth/logout', 'POST', {});
  await c.login(0);
  assert.equal((await c('cart')).itemCount, 3);
  assert.equal((await c('cart/2', 'PATCH', { quantity: 0 })).itemCount, 0);
  await add(1);
  assert.equal((await c('cart/2', 'DELETE')).itemCount, 0);
});
test('end-to-end purchase, receipt ownership, stock and server-computed totals', async () => {
  const a = client(),
    b = client();
  const shopper = {
    name: 'Demo customer',
    email: 'purchase@example.org',
    password: 'purchase-run',
  };
  await a('auth/register', 'POST', shopper, 201);
  await a('auth/logout', 'POST', {});
  await a('auth/login', 'POST', shopper);
  await b.login(1);
  const p = (await a('products')).products[0];
  const bag = await a('cart', 'POST', { productId: p.id, quantity: 1 });
  assert.equal(bag.shipping_cents, 4900);
  assert.equal((await b('cart')).itemCount, 0);
  const update = await a('cart/' + p.id, 'PATCH', { quantity: 2 });
  assert.equal(update.shipping_cents, 0);
  await a('orders', 'POST', { ...shipping, shippingPostalCode: 'bad' }, 400);
  const { order } = await a('orders', 'POST', { ...shipping, total_cents: 1 }, 201);
  assert.equal(order.total_cents, p.price_cents * 2);
  assert.equal(order.items[0].quantity, 2);
  assert.equal(order.items[0].product_name, p.name);
  assert.equal(order.status, 'confirmed');
  assert.equal((await a('products/' + p.id)).product.stock, p.stock - 2);
  assert.equal((await a('cart')).itemCount, 0);
  assert.deepEqual((await a('orders')).orders, [order]);
  assert.deepEqual((await a('orders/' + order.id)).order, order);
  await b('orders/' + order.id, 'GET', undefined, 404);
  assert.deepEqual((await b('orders')).orders, []);
  await a('orders', 'POST', shipping, 409);
  seed(db);
  assert.equal((await a('products/' + p.id)).product.stock, p.stock - 2);
});
test('failed checkout rolls back the first line after another buyer takes the last units', async () => {
  const a = client(),
    b = client();
  await a.login(0);
  await b.login(1);
  const original = (await a('products/1')).product.stock;
  const available = (await b('products/3')).product.stock;
  await a('cart', 'POST', { productId: 1, quantity: 1 });
  await a('cart', 'POST', { productId: 3, quantity: 1 });
  await b('cart', 'POST', { productId: 3, quantity: available });
  await b('orders', 'POST', shipping, 201);
  await a('orders', 'POST', shipping, 409);
  assert.equal((await a('products/1')).product.stock, original);
  assert.equal((await a('cart')).itemCount, 2);
  assert.deepEqual((await a('orders')).orders, []);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('reject ambiguous IDs and malformed optional text without losing omitted defaults', () => {
  for (const value of ['1e1', '0x10', '1.0', [1], true, {}, 0, -1]) {
    assert.throws(() => numberId(value), { status: 400 });
  }
  assert.equal(numberId('12'), 12);
  assert.equal(textField(undefined, 'Note', 80, 0), '');
  assert.equal(textField('  ok  ', 'Note', 80, 0), 'ok');
  for (const value of [[], {}, false, 0, null]) {
    assert.throws(() => textField(value, 'Note', 80, 0), { status: 400 });
  }
});
