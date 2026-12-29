import { Router } from 'express';
import { numberId, textField, requireValue } from '../middleware/errorHandler.js';

export function productsRoutes(db) {
  const router = Router();
  const sorts = {
    featured: 'id ASC',
    price_asc: 'price_cents ASC,id ASC',
    price_desc: 'price_cents DESC,id ASC',
    newest: 'created_at DESC,id DESC',
  };
  router.get('/', (req, res) => {
    const search = textField(req.query.search ?? '', 'Search', 90, 0).toLowerCase();
    const category = textField(req.query.category ?? '', 'Category', 40, 0);
    const sort = req.query.sort ?? 'featured';
    requireValue(typeof sort === 'string' && Object.hasOwn(sorts, sort), 'Invalid sort order.');
    const page = numberId(req.query.page ?? 1, 'page');
    const limit = numberId(req.query.limit ?? 12, 'limit');
    requireValue(limit <= 48 && page <= 100000, 'Pagination is out of range.');
    const filter = `WHERE instr(lower(name||' '||variant||' '||category),?)>0
     AND (?='' OR category=? COLLATE NOCASE)`;
    const args = [search, category, category];
    const { total } = db.prepare('SELECT count(*) AS total FROM products ' + filter).get(...args);
    // SQL keywords are selected exclusively from the fixed map above.
    const products = db
      .prepare(`SELECT * FROM products ${filter} ORDER BY ${sorts[sort]} LIMIT ? OFFSET ?`)
      .all(...args, limit, (page - 1) * limit);
    const categories = db
      .prepare('SELECT DISTINCT category FROM products ORDER BY category')
      .pluck()
      .all();
    res.json({ products, categories, page, limit, total, pages: Math.ceil(total / limit) });
  });
  router.get('/:id', (req, res) => {
    const product = db.prepare('SELECT * FROM products WHERE id=?').get(numberId(req.params.id));
    requireValue(product, 'Product not found.', 404);
    res.json({ product });
  });
  return router;
}
