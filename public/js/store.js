let category = '',
  generation = 0,
  currentPage = 1,
  searchTimer;
function productCard(p) {
  return `<article>
 <a href="/product.html?id=${p.id}">${visual(p)}<h3>${esc(p.name)}</h3></a>
 <small>${esc(p.variant)}</small>
 <div class="row spread price"><b>${money(p.price_cents)}</b><small>${p.stock ? p.stock + ' in stock' : 'Sold out'}</small></div>
 <div class="actions"><a class="btn secondary" href="/product.html?id=${p.id}">View details</a>
 <button data-add="${p.id}" class="primary" ${p.stock ? '' : 'disabled'}>Add to cart</button></div>
 </article>`;
}
async function listing() {
  const version = ++generation;
  const query = new URLSearchParams({
    category,
    search: $('#search').value,
    sort: $('#sort').value,
    page: currentPage,
    limit: 8,
  });
  const grid = $('#products');
  grid.setAttribute('aria-busy', 'true');
  try {
    const { products, categories, total, pages } = await api('products?' + query);
    if (version !== generation) return;
    $('.categories').innerHTML = ['', ...categories]
      .map(
        (c) =>
          `<button data-category="${esc(c)}" aria-pressed="${category === c}">${esc(c || 'All')}</button>`,
      )
      .join('');
    grid.innerHTML =
      products.map(productCard).join('') ||
      '<div class="empty">No matches. Try another search or category.</div>';
    $('#pagination').innerHTML =
      pages > 1
        ? `<button class="secondary" data-page="-1" ${currentPage === 1 ? 'disabled' : ''}>Previous</button><span>${currentPage} / ${pages} &nbsp; · &nbsp; ${total} products</span><button class="secondary" data-page="1" ${currentPage === pages ? 'disabled' : ''}>Next</button>`
        : '';
  } catch (error) {
    if (version === generation)
      grid.innerHTML = `<div class="empty">${esc(error.message)} <button id="retry">Retry</button></div>`;
  } finally {
    if (version === generation) grid.removeAttribute('aria-busy');
  }
}
init(async () => {
  main.innerHTML = `<section class="hero"><div class="intro"><div class="kicker">PAPER TRAIL &nbsp; / &nbsp; THE DESK COLLECTION</div>
 <h1>Room for<br>every idea.</h1>
 <a class="btn primary" href="#shop">Shop the collection ${icon('arrow-down')}</a></div>
 <div class="scene" aria-hidden="true">${['planner', 'field-notes', 'clips', 'pens'].map((name) => `<img alt="" class="${name}" src="/assets/products/${name}.svg">`).join('')}</div></section>
 <section id="shop" class="row spread wrap heading"><h2>Shop stationery</h2>
 <div class="row tools"><div class="search">${icon('search')}<input aria-label="Search products" type="search" id="search" maxlength="90" placeholder="Search products"></div>
 <select aria-label="Sort products" id="sort"><option value="featured">Featured</option><option value="newest">Newest</option><option value="price_asc">Price ↑</option><option value="price_desc">Price ↓</option></select></div></section>
 <div class="row categories"></div>
 <section id="products" class="grid" aria-live="polite"><div class="empty">Loading products…</div></section>
 <div class="row" id="pagination"></div>`;
  $('#search').oninput = () => {
    currentPage = 1;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(listing, 160);
  };
  $('#sort').onchange = () => {
    currentPage = 1;
    listing();
  };
  main.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.add) return run(b, () => addToCart(Number(b.dataset.add), 1));
    if (b.dataset.page) {
      currentPage += Number(b.dataset.page);
      $('#shop').scrollIntoView();
    }
    if (b.hasAttribute('data-category')) {
      category = b.dataset.category;
      currentPage = 1;
    }
    listing();
  };
  await listing();
});
