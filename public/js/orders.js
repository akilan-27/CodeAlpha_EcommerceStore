function receipt(o, single) {
  const date = new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return `<article class="panel stack"><div class="row spread wrap"><h2>Order #${o.id}</h2><span class="tag">${esc(o.status)}</span></div>
 <small>${esc(date)} · Cash on delivery (demo)</small>
 ${o.items.map((p) => `<div class="row spread"><span>${p.quantity} × ${esc(p.product_name)}</span><b>${money(p.unit_price_cents * p.quantity)}</b></div>`).join('')}
 <div class="row spread"><span>Delivery</span>${money(o.shipping_cents)}</div>
 <div class="row spread grand"><b>Order total</b><strong>${money(o.total_cents)}</strong></div>
 ${single ? `<p>${esc(o.shipping_name)} · ${esc(o.shipping_address)}, ${esc(o.shipping_city)} ${esc(o.shipping_postal_code)}</p><a class="btn secondary" href="/orders.html">All orders</a>` : `<a class="btn secondary" href="/orders.html?id=${o.id}">View receipt</a>`}</article>`;
}
init(async () => {
  const id = params.get('id');
  const list = id
    ? [(await api('orders/' + encodeURIComponent(id))).order]
    : (await api('orders')).orders;
  main.innerHTML = `<div class="orders stack"><h1 class="page-title">${id ? 'Order receipt' : 'My orders'}</h1>
 ${list.map((o) => receipt(o, !!id)).join('') || '<div class="empty stack">No orders yet.<a class="btn primary" href="/">Shop stationery</a></div>'}</div>`;
}, true);
