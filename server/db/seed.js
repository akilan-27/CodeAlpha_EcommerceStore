import bcrypt from 'bcryptjs';
import { openDatabase } from './database.js';

const catalog = [
  [
    'Field Notes',
    'Notebooks',
    'Moss · A5 dotted',
    449,
    'A lay-flat journal for ideas and field sketches. Includes 160 dot-grid pages of 100 gsm ivory paper, a stitched spine and a ribbon marker.',
    'field-notes',
    18,
    4.9,
  ],
  [
    'Studio Pencil Set',
    'Writing',
    'Cedar · Set of 5',
    249,
    'Five hexagonal graphite pencils with a cedar finish. A balanced HB core gives you precise lines and smooth shading.',
    'pencils',
    23,
    4.6,
  ],
  [
    'Sunday Planner',
    'Notebooks',
    'Apricot · Undated',
    599,
    'Plan 52 weeks with a full spread for each week, a space for priorities and room for notes. Start any week of the year.',
    'planner',
    9,
    4.8,
  ],
  [
    'Loop Clips',
    'Desk',
    'Brass · Set of 5',
    189,
    'Five oversized wire clips hold loose pages together or mark a favourite passage. Each clip measures 50 mm.',
    'clips',
    12,
    4.4,
  ],
  [
    'Tide Journal',
    'Notebooks',
    'Indigo · A6 ruled',
    349,
    'A pocket journal with 96 lined pages and a cloth cover. The compact A6 size travels easily in your everyday bag.',
    'tide',
    14,
    4.7,
  ],
  [
    'Fine Point Duo',
    'Writing',
    'Black ink · 0.5 mm',
    299,
    'Two fine gel pens with metal clips and quick-drying black ink. Use them for precise diagrams and everyday notes.',
    'pens',
    11,
    4.8,
  ],
  [
    'Grid Memo Pad',
    'Desk',
    'Lilac · 80 sheets',
    199,
    'A tear-off pad with a faint 5 mm grid. Use it to sketch interfaces, list errands or map out tomorrow’s tasks.',
    'pad',
    16,
    4.3,
  ],
  [
    'Studio Tapes',
    'Craft',
    'Washi · Set of 3',
    279,
    'Three rolls of low-tack paper tape in complementary colours. Each roll is 15 mm wide and 5 metres long.',
    'tapes',
    8,
    4.6,
  ],
  [
    'Chisel Highlighters',
    'Writing',
    'Pastels · Set of 3',
    329,
    'Soft translucent ink makes headings stand out without hiding the text. The chisel tip draws both thin and broad strokes.',
    'markers',
    14,
    4.5,
  ],
  [
    'Oak Desk Tray',
    'Desk',
    'Natural oak · 22 cm',
    699,
    'A shallow, rounded tray for keys, pencils and small tools. The felt base protects polished desks.',
    'tray',
    7,
    4.9,
  ],
  [
    'Garden Stickers',
    'Craft',
    'Matte paper · 2 sheets',
    149,
    'Two sheets of colourful, die-cut flower stickers for decorating letters, journals and gift tags.',
    'stickers',
    26,
    4.7,
  ],
  [
    'Cotton Twine',
    'Craft',
    'Terracotta · 30 m',
    159,
    'Soft, two-tone cotton twine for wrapping gifts and tying bundles. The reusable spool keeps ends from tangling.',
    'twine',
    16,
    4.5,
  ],
];
export const demoUsers = [
  { name: 'Maya Iyer', email: 'maya@example.com', password: 'MayaShop!27' },
  { name: 'Ravi Kumar', email: 'ravi@example.com', password: 'RaviShop!27' },
];

export function seed(db, { demo = true } = {}) {
  const product =
    db.prepare(`INSERT INTO products (name,category,variant,price_cents,description,slug,stock,rating,image_url)
 VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`);
  const user = db.prepare(
    'INSERT INTO users (name,email,password_hash) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING',
  );
  const exists = db.prepare('SELECT 1 FROM users WHERE email=?');
  db.transaction(() => {
    for (const [name, category, variant, rupees, description, slug, stock, rating] of catalog)
      product.run(
        name,
        category,
        variant,
        rupees * 100,
        description,
        slug,
        stock,
        rating,
        '/assets/products/' + slug + '.svg',
      );
    if (demo)
      for (const u of demoUsers) {
        if (!exists.get(u.email)) user.run(u.name, u.email, bcrypt.hashSync(u.password, 12));
      }
  }).immediate();
  return db
    .prepare(
      'SELECT count(*) AS products, count(DISTINCT category) AS categories, (SELECT count(*) FROM users) AS users FROM products',
    )
    .get();
}
if (import.meta.main) {
  const db = openDatabase();
  try {
    console.log('Seed complete', seed(db, { demo: process.env.NODE_ENV !== 'production' }));
  } finally {
    db.close();
  }
}
