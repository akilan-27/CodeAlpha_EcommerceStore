init(async () => {
  const id = Number(params.get('id'));
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Choose a product from the store.');
  const { product: p } = await api('products/' + id);
  document.title = p.name + ' · Paper Trail';
  main.innerHTML = `<a href="/" class="back row">${icon('arrow-left')}Back to store</a>
 <section class="detail">${visual(p)}
 <div class="stack"><div class="row spread"><span class="tag">${esc(p.category)}</span><span>★ ${p.rating.toFixed(1)} / 5</span></div>
 <h1>${esc(p.name)}</h1><small>${esc(p.variant)}</small><h2>${money(p.price_cents)}</h2>
 <p>${esc(p.description)}</p>
 <strong>${p.stock ? p.stock + ' in stock' : 'Sold out'}</strong>
 <form class="row quantity"><label>Quantity<input name="quantity" type="number" min="1" max="${p.stock}" value="1" required ${p.stock ? '' : 'disabled'}></label>
 <button class="primary" ${p.stock ? '' : 'disabled'}>${icon('shopping-bag')}Add to cart</button></form>
 <small>Free delivery from ₹799. Otherwise ₹49.</small><a class="btn secondary" href="/cart.html">View cart ${icon('arrow-right')}</a>
 </div></section>`;
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const qty = Number(e.currentTarget.elements.quantity.value);
    run(e.submitter, () => addToCart(id, qty));
  };
});
