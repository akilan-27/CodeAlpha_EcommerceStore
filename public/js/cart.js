function draw() {
  $('#badge').textContent = cart.itemCount;
  const invalid = cart.items.some((i) => i.quantity > i.stock);
  main.innerHTML = `<h1 class="page-title">Shopping cart</h1>`;
  if (!cart.itemCount) {
    main.innerHTML += emptyCart;
    return;
  }
  const items = cart.items
    .map(
      (i) => `<article class="line row" data-product="${i.product_id}">
 <a href="/product.html?id=${i.product_id}">${visual(i)}</a>
 <div class="line-content"><h3>${esc(i.name)}</h3><small>${money(i.price_cents)} each</small>
 <div class="controls row"><button data-step="-1" aria-label="Decrease ${esc(i.name)}">${icon('minus', 16)}</button>${i.quantity}
 <button data-step="1" aria-label="Increase ${esc(i.name)}" ${i.quantity >= i.stock ? 'disabled' : ''}>${icon('plus', 16)}</button></div>
 ${i.stock < i.quantity ? `<p class="danger">Only ${i.stock} left. Adjust this item.</p>` : ''}</div>
 <div class="end"><b>${money(i.line_total_cents)}</b><br><button class="danger" data-remove aria-label="Remove ${esc(i.name)}">${icon('trash-2', 17)} Remove</button></div>
 </article>`,
    )
    .join('');
  main.innerHTML += `<div class="split"><section class="stack">${items}<a href="/" class="row">${icon('arrow-left')}Continue shopping</a></section>
 ${totals(cart, '<small>Free delivery from ₹799.</small>' + (invalid ? '<p class="danger">Update unavailable items first.</p>' : '<a class="btn primary" href="/checkout.html">Proceed to checkout</a>'))}</div>`;
}
init(() => {
  draw();
  main.onclick = (e) => {
    const button = e.target.closest('button');
    if (!button || main.hasAttribute('aria-busy')) return;
    const id = Number(button.closest('[data-product]').dataset.product);
    const item = cart.items.find((p) => p.product_id === id);
    run(button, async () => {
      main.setAttribute('aria-busy', 'true');
      try {
        cart = button.hasAttribute('data-remove')
          ? await api('cart/' + id, 'DELETE')
          : await api('cart/' + id, 'PATCH', {
              // Stock may have fallen by several units since the item was added.
              quantity: Math.min(item.stock, item.quantity + Number(button.dataset.step)),
            });
        draw();
        toast('Cart updated');
      } finally {
        main.removeAttribute('aria-busy');
      }
    });
  };
}, true);
