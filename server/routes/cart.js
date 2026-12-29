import { Router } from 'express';
import { numberId, requireValue } from '../middleware/errorHandler.js';

export function readCart(db, userId) {
  const items = db
    .prepare(
      `SELECT c.product_id,c.quantity,p.name,p.price_cents,p.variant,p.image_url,p.stock,
   c.quantity*p.price_cents AS line_total_cents FROM cart_items c JOIN products p
   ON p.id=c.product_id WHERE user_id=? ORDER BY c.id`,
    )
    .all(userId);
  const subtotal_cents = items.reduce((sum, i) => sum + i.line_total_cents, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const shipping_cents = subtotal_cents > 0 && subtotal_cents < 79900 ? 4900 : 0;
  return {
    items,
    itemCount,
    subtotal_cents,
    shipping_cents,
    total_cents: subtotal_cents + shipping_cents,
  };
}
export function cartRoutes(db) {
  const router = Router();
  const remove = db.prepare('DELETE FROM cart_items WHERE user_id=? AND product_id=?');
  const change = db.transaction((user, productId, quantity, increment) => {
    requireValue(
      Number.isSafeInteger(quantity) && quantity >= (increment ? 1 : 0),
      'Invalid quantity.',
    );
    const product = db.prepare('SELECT stock FROM products WHERE id=?').get(productId);
    requireValue(product, 'Product not found.', 404);
    const previous = db
      .prepare('SELECT quantity FROM cart_items WHERE user_id=? AND product_id=?')
      .get(user, productId);
    if (!increment) requireValue(previous, 'Item is not in this cart.', 404);
    const next = quantity + (increment ? previous?.quantity || 0 : 0);
    requireValue(next <= product.stock, 'Not enough stock. Reduce the quantity.', 409);
    if (next === 0) remove.run(user, productId);
    else
      db.prepare(
        `INSERT INTO cart_items(user_id,product_id,quantity) VALUES (?,?,?)
     ON CONFLICT(user_id,product_id) DO UPDATE SET quantity=excluded.quantity`,
      ).run(user, productId, next);
    return readCart(db, user);
  });
  router.get('/', (req, res) => res.json(readCart(db, req.user.id)));
  router.post('/', (req, res) =>
    res.json(
      change.immediate(req.user.id, numberId(req.body.productId), req.body.quantity ?? 1, true),
    ),
  );
  router.patch('/:productId', (req, res) =>
    res.json(
      change.immediate(req.user.id, numberId(req.params.productId), req.body.quantity, false),
    ),
  );
  router.delete('/:productId', (req, res) => {
    remove.run(req.user.id, numberId(req.params.productId));
    res.json(readCart(db, req.user.id));
  });
  return router;
}
