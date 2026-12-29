import { Router } from 'express';
import { readCart } from './cart.js';
import { numberId, requireValue, textField } from '../middleware/errorHandler.js';

export function ordersRoutes(db) {
  const router = Router();
  const getLines = db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id');
  function receipt(order) {
    requireValue(order, 'Order not found.', 404);
    return { ...order, items: getLines.all(order.id) };
  }
  const getOrder = (id, user) =>
    receipt(db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(id, user));
  const reserve = db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?');
  const insertLine =
    db.prepare(`INSERT INTO order_items(order_id,product_id,product_name,unit_price_cents,quantity)
   VALUES(?,?,?,?,?)`);
  const checkout = db.transaction((user, shipping) => {
    const cart = readCart(db, user);
    requireValue(cart.itemCount, 'Your cart is empty.', 409);
    const order = db
      .prepare(
        `INSERT INTO orders(user_id,subtotal_cents,shipping_cents,total_cents,
     shipping_name,shipping_address,shipping_city,shipping_postal_code) VALUES(?,?,?,?,?,?,?,?)`,
      )
      .run(user, cart.subtotal_cents, cart.shipping_cents, cart.total_cents, ...shipping);
    for (const p of cart.items) {
      const result = reserve.run(p.quantity, p.product_id, p.quantity);
      requireValue(result.changes === 1, `Stock changed for ${p.name}. Review your cart.`, 409);
      insertLine.run(order.lastInsertRowid, p.product_id, p.name, p.price_cents, p.quantity);
    }
    db.prepare('DELETE FROM cart_items WHERE user_id=?').run(user);
    return getOrder(order.lastInsertRowid, user);
  });
  router.post('/', (req, res) => {
    const { shippingName, shippingAddress, shippingCity, shippingPostalCode } = req.body;
    const postalCode = textField(shippingPostalCode, 'PIN code', 6, 6);
    requireValue(/^[1-9]\d{5}$/.test(postalCode), 'Enter a valid six-digit PIN code.');
    const shipping = [
      textField(shippingName, 'Recipient', 70, 2),
      textField(shippingAddress, 'Address', 200, 5),
      textField(shippingCity, 'City', 80, 2),
      postalCode,
    ];
    res.status(201).json({ order: checkout.immediate(req.user.id, shipping) });
  });
  router.get('/', (req, res) => {
    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC')
      .all(req.user.id);
    res.json({ orders: orders.map(receipt) });
  });
  router.get('/:id', (req, res) =>
    res.json({ order: getOrder(numberId(req.params.id), req.user.id) }),
  );
  return router;
}
