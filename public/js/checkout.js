init(() => {
  if (!cart.itemCount) {
    main.innerHTML = emptyCart;
    return;
  }
  const lines = cart.items
    .map(
      (p) =>
        `<div class="row spread"><span>${p.quantity} × ${esc(p.name)}</span>${money(p.line_total_cents)}</div>`,
    )
    .join('');
  main.innerHTML = `<h1 class="page-title">Checkout</h1><div class="split">
 <form class="panel stack" id="shipping"><h2>Delivery details</h2>
 <p>Demo checkout only. Please use fictional details.</p>
 <label>Recipient name<input name="shippingName" autocomplete="off" minlength="2" maxlength="70" required></label>
 <label>Street address<textarea name="shippingAddress" minlength="5" maxlength="200" required></textarea></label>
 <label>City<input name="shippingCity" minlength="2" maxlength="80" required></label>
 <label>PIN code<input name="shippingPostalCode" inputmode="numeric" pattern="[1-9][0-9]{5}" placeholder="6 digits" maxlength="6" required></label></form>
 <div class="stack"><section class="stack panel"><h3>In your cart</h3>${lines}<a href="/cart.html">Edit cart</a></section>
 ${totals(cart, '<small>Cash on delivery · Simulated</small><button class="primary" form="shipping" type="submit">Place order</button>')}</div></div>`;
  $('#shipping').onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    run(e.submitter, async () => {
      const { order } = await api('orders', 'POST', data);
      $('#badge').textContent = '0';
      main.innerHTML = `<section class="panel stack account-box" role="status"><span class="tag">Confirmed</span>
     <h1>Order #${order.id}</h1><p>Your demo order was saved. No payment or shipment will take place.</p>
     <h3>Total · ${money(order.total_cents)}</h3><a class="btn primary" href="/orders.html?id=${order.id}">View receipt</a><a class="btn secondary" href="/">Continue shopping</a></section>`;
      window.scrollTo(0, 0);
    });
  };
}, true);
