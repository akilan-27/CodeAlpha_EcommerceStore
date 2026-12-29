# Paper Trail

**CodeAlpha Full Stack Development Internship · Task 1 · Simple E-commerce Store**

Paper Trail is an online stationery shop. Customers can browse 12 products across four categories, save a cart between visits, place a demo order and look up their receipts.

| Field Notes | Studio Pencil Set | Sunday Planner | Loop Clips |
| :---: | :---: | :---: | :---: |
| ![Green notebook](public/assets/products/field-notes.svg) | ![Cedar pencils](public/assets/products/pencils.svg) | ![Orange planner](public/assets/products/planner.svg) | ![Brass paper clips](public/assets/products/clips.svg) |

## Features

- Browse by category, search by name or variant, sort by price or date and page through results.
- Open product details with a local illustration, rating, available stock and quantity selector.
- Register with an email and password. Sign in again to recover the saved cart.
- Adjust quantities, remove items and review the delivery charge. Delivery costs ₹49 below ₹799 and is free from ₹799.
- Confirm a cash-on-delivery demo order. View past orders and itemized receipts from your own account.

**This is a local demo.** No real payment or shipment takes place. Use fictional details, particularly on shared demo accounts.

## Quick start

Use Node.js 24.2 or later in the Node 24 series, with npm. The project uses a native SQLite package. If a matching binary is unavailable, npm will need Python and a C++ build toolchain.

```sh
git clone https://github.com/akilan-27/CodeAlpha_EcommerceStore.git
cd CodeAlpha_EcommerceStore
npm install
```

Copy `.env.example` to `.env`. On Windows PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`. The development defaults work unchanged.

```sh
npm run seed
npm test
npm start
```

Open [Paper Trail on your computer](http://127.0.0.1:3101). Press Ctrl+C to stop the server. The first seed creates the SQLite file, tables, products and accounts. Repeating it leaves existing inventory, orders and accounts intact. Tests use a separate temporary database.

### Local demo accounts

| Name | Email | Password |
| --- | --- | --- |
| Maya Iyer | `maya@example.com` | `MayaShop!27` |
| Ravi Kumar | `ravi@example.com` | `RaviShop!27` |

To check order privacy, place an order as Maya. Log out and sign in as Ravi, then open the same receipt link. It should return “Order not found.”

### Configuration

| Variable | Development default | Use |
| --- | --- | --- |
| `PORT` | `3101` | HTTP port |
| `HOST` | `127.0.0.1` | Bind address |
| `DB_FILE` | `paper-trail.sqlite` | Absolute path or path relative to this repository |
| `JWT_SECRET` | Blank | Blank generates a fresh key each launch and signs users out on restart |
| `NODE_ENV` | `development` | Production enables secure cookies, requires a secret and skips demo user creation |

For an isolated hosted instance, use a fresh database, persistent storage, HTTPS and a reverse proxy forwarding the original Host header. Never reuse a database containing the public demo logins. Generate a private signing secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and set it in your environment. Keep `.env` private. The sample app uses one server and a local database. It has no real payment gateway or fulfillment service.

## Architecture

The seven HTML pages use CSS Grid, Flexbox and vanilla JavaScript. Express 5 serves both the frontend and the same-origin JSON API. SQLite runs through `better-sqlite3`. All prices use integers in paise, with the API field suffix `_cents`. Product ratings are sample catalogue data. SVG illustrations, Lucide icons and Fontsource fonts are served locally.

```mermaid
flowchart TD
  A[Product page] --> B[Cart in SQLite]
  B --> C[Review address and totals]
  C --> D[Begin checkout transaction]
  D --> E{All stock updates succeed?}
  E -->|Yes| F[Store line prices and clear cart]
  F --> G[Commit and show receipt]
  E -->|No| H[Roll back order and stock changes]
  H --> B
```

Checkout recalculates prices and shipping on the server. Each stock change includes a sufficient-quantity condition. Order items preserve the name and unit price at purchase. The entire transaction rolls back if a product sells out.

Passwords use bcrypt with cost 12. An HttpOnly, SameSite cookie carries a signed JWT. Each session has a database entry so logout invalidates the token immediately. Protected queries use the authenticated user's ID. The server uses bound query parameters, a fixed sort allowlist, Helmet, same-origin checks, account rate limits and central error handling.

### Folder structure

| Path | Contents |
| --- | --- |
| [server/app.js](server/app.js) and [server/server.js](server/server.js) | Middleware, routes, HTTP listener and shutdown |
| [server/db/](server/db/) | Database connection, SQL schema and repeatable seed |
| [server/middleware/](server/middleware/) | Session checks, validation and error responses |
| [server/routes/](server/routes/) | Authentication, products, cart and orders |
| [public/](public/) | Store, product, cart, checkout, orders, login and registration pages |
| [public/css/](public/css/) and [public/js/](public/js/) | Responsive styles, API client and page logic |
| [public/assets/products/](public/assets/products/) | Twelve local SVG illustrations |
| [tests/smoke.test.js](tests/smoke.test.js) | HTTP and database integration tests |

## REST API

Send JSON bodies with `Content-Type: application/json`. The browser handles the authentication cookie. Errors use an `error` string. Private routes return HTTP 401 when signed out.

| Method | Endpoint | Access | Request and result |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | `name`, `email`, `password`. Creates a user and signs in. |
| POST | `/api/auth/login` | Public | `email`, `password`. Returns the user and sets a session cookie. |
| POST | `/api/auth/logout` | Private | Revokes the session and clears the cookie. |
| GET | `/api/auth/me` | Private | Returns the current user. |
| GET | `/api/products` | Public | Optional `search`, `category`, `page`, `limit` and `sort`. Returns products, categories and pagination counts. |
| GET | `/api/products/:id` | Public | Returns a product including stock, price and rating. |
| GET | `/api/cart` | Private | Returns items, item count, subtotal, delivery and total. |
| POST | `/api/cart` | Private | `productId`, `quantity`. Adds units up to available stock. |
| PATCH | `/api/cart/:productId` | Private | Sets `quantity`. Zero removes the line. |
| DELETE | `/api/cart/:productId` | Private | Removes a line. Returns the updated cart. |
| POST | `/api/orders` | Private | Accepts the delivery fields below. Returns the confirmed order with its items. |
| GET | `/api/orders` | Private | Returns the current user's orders, newest first. |
| GET | `/api/orders/:id` | Private | Returns a receipt. Missing or inaccessible orders return HTTP 404. |

Product sorting accepts `featured`, `newest`, `price_asc` and `price_desc`. The default API page size is 12 and the maximum is 48. The storefront shows eight products per page.

### Example checkout request

```json
{
  "shippingName": "Demo User",
  "shippingAddress": "12 Sample Road",
  "shippingCity": "Chennai",
  "shippingPostalCode": "600001"
}
```

## Verification

Run `npm test` to start a temporary HTTP server. The suite covers all 13 API operations, seven HTML pages, local assets, repeatable seeding, password hashing, cookie revocation, input validation and order ownership. It also tests a stock conflict in which another shopper buys the last units after an item is added to a cart.

## Two-minute LinkedIn video walkthrough script

| Time | Show | Suggested narration |
| --- | --- | --- |
| 0:00–0:15 | Storefront and catalogue | “This is Paper Trail, my e-commerce project for the CodeAlpha full-stack internship. It takes a customer from browsing stationery through to a saved order receipt.” |
| 0:15–0:35 | Filter Notebooks, open Field Notes | “The store has twelve illustrated products across four categories. I can filter by category, search by name and sort by price. Each product page shows the rating, description and remaining stock.” |
| 0:35–0:55 | Sign in, add a notebook and increase quantity | “After signing in I can add a notebook to my cart. The cart is saved in SQLite. Watch the delivery charge change when I increase the quantity to two and cross the free-delivery threshold.” |
| 0:55–1:15 | Enter fictional details and place the order | “This checkout simulates cash on delivery. Express recalculates the total, checks inventory, saves the order and clears the cart in one transaction. If stock runs out, the customer keeps their cart.” |
| 1:15–1:35 | Open the receipt and order history | “The receipt stores each product's original price. Orders belong to the signed-in customer. The server checks ownership each time someone opens a receipt, even if they already know its link.” |
| 1:35–2:00 | Show the routes, passing tests and repository | “The frontend uses HTML, CSS and JavaScript. The backend uses Express, SQLite, bcrypt and signed session tokens. The automated tests check every route, including failed checkout and private receipts. You can find the source code and setup guide in my GitHub repository, CodeAlpha_EcommerceStore.” |

Include the [GitHub repository link](https://github.com/akilan-27/CodeAlpha_EcommerceStore) in the LinkedIn post and tag **@CodeAlpha**. Use a demo account and avoid showing credentials or environment files on screen.
