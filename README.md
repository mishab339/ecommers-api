# RioLabs E-commerce REST API

Node.js 22, TypeScript, Express 5 and Mongoose 8. The API manages customers, nested categories, products and orders. MongoDB must support transactions. Both setups below use a single-node replica set named `rs0`.

## Configure a fresh checkout

Run commands from the repository root. Copy `.env.example` to `.env` only on first setup. Use `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in a POSIX shell. Generate a random secret and paste it into `JWT_SECRET` in the local file.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

With Docker alone, use `docker run --rm node:22-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` instead. Never commit the secret.

| Variable | Purpose |
| --- | --- |
| JWT_SECRET | Required, at least 32 characters. Use a unique random value. |
| PORT | Host port, default 3000. |
| MONGODB_URI | Local default `mongodb://127.0.0.1:27018/riolabs?replicaSet=rs0`. Compose overrides it with the internal Mongo service. |
| CORS_ORIGINS | Optional comma-separated browser origins without trailing slashes. Empty by default. |
| MONGOD_PATH | Optional path to the local mongod executable. Set in the shell before starting the local database. |

## Option A - Docker Compose

Use Docker with the Compose v2 plugin. Configure the secret above first.

```sh
docker compose up -d --build --wait
docker compose exec api node dist/modules/users/create-admin.js admin@example.com
docker compose run --build --rm test
```

Compose initializes MongoDB on the internal network, waits for a primary and exposes the API on loopback. Save the generated admin password when shown. Stop with `docker compose down`. The named volume keeps the database between runs.

## Option B - Local development

Install Node.js 22 and MongoDB Server with `mongod` on PATH. The helper also detects the default MongoDB 9.0 Windows installation. Use two terminals.

```sh
npm ci
npm run db:local
```

Leave that terminal running. If the project replica set is already running on port 27018, skip starting it again. Its data is stored in `.mongo-local/`. A standalone server on port 27017 can run alongside it.

```sh
npm run admin:create -- admin@example.com
npm run dev
```

Create the administrator once and save the generated password. To run compiled code, replace `npm run dev` with `npm run build` followed by `npm start`. The API waits for MongoDB before listening.

## Try the API

Open [Swagger UI](http://localhost:3000/docs/) or import the [OpenAPI JSON](http://localhost:3000/openapi.json). The base path is `/api/v1`. Check `GET /api/v1/health` for liveness. In Swagger, use **Try it out** and replace sample IDs with returned IDs.

1. Call `POST /auth/login` with the administrator email and password. Copy `data.accessToken` into **Authorize** without the Bearer prefix. Access tokens last up to 15 minutes.
2. Create a root through `POST /categories` with `{"name":"Electronics"}`. Create a child using the returned `data.category.id` as `parentId`. Inspect `GET /categories/tree`.
3. Call `POST /products` using the child ID in the following body. Save `data.product._id`.

```json
{
  "name": "Travel charger",
  "sku": "CHG-01",
  "categoryId": "64a123456789abcdef123456",
  "price": 25,
  "salePrice": 19.95,
  "stock": 5
}
```

4. Browse `GET /products?search=charger&minPrice=10&maxPrice=20&sort=price&page=1&limit=10`. Add `categoryId` with the root ID to include descendants. Sorting accepts `price`, `-price`, `name`, `-name` and `newest`. Prices use the sale price when available.
5. Register through `POST /auth/register` with name, email and password (minimum 8 characters, maximum 72 UTF-8 bytes). Log in as that customer and replace the admin token in Swagger.
6. Submit `POST /orders` with the actual product ID in `{"items":[{"productId":"64a123456789abcdef123456","quantity":2}]}`. The example purchase totals 39.90 and leaves three units. Read `GET /orders` or `GET /orders/{id}`.
7. Cancel using `PATCH /orders/{id}/cancel` with no body. To test fulfillment, create another order and switch back to the admin token. Send `{"status":"Confirmed"}` to `PATCH /orders/{id}/status`, then advance one step at a time.
8. As admin, list accounts through `GET /users` and toggle a customer using `PATCH /users/{id}/status` with `{"isActive":false}` or `{"isActive":true}`.

## Session management

Each login creates an independent session. Keep the token pair private. Send the access token in the Authorization header as `Bearer <accessToken>`. The response data includes `expiresIn` in seconds and an absolute `refreshExpiresAt` date seven days from login.

- Send `POST /api/v1/auth/refresh` with JSON `{"refreshToken":"<current refresh token>"}` when the access token expires. No bearer header is required. Replace both saved tokens and update Swagger Authorize. Only one simultaneous exchange can succeed. Refreshing leaves the original seven-day deadline in place.
- Send `POST /api/v1/auth/logout` with the current bearer token and no body. A 204 response means that session has ended. Discard both tokens. Other devices remain signed in. If the access token already expired, refresh it first.
- MongoDB stores only a SHA-256 digest of the random refresh token. A session lookup enforces expiration and revocation on every protected request. Tokens issued before session support require a fresh login.

## Design and business rules

- Routes apply middleware and dispatch to module controllers. Each module defines request rules in a matching validation file. Route middleware validates inputs. Controllers call services and send responses. Only services access the database and enforce business rules. Shared ID and pagination rules live in src/middleware/validation.ts. The order service owns checkout and inventory transactions. JWT middleware loads the current user on each protected request, so role and account status changes apply immediately. Public registration creates customers only. Passwords use bcrypt with cost 12.
- Categories use flat parent references in a versioned catalog document. Tree construction is iterative. A move cannot create a cycle or duplicate a sibling name. Set parentId to null to move to the root. Deletion requires no children or assigned non-deleted products. There is no fixed hierarchy depth. The catalog must fit MongoDB's 16 MB document limit.
- Product writes synchronize with catalog revisions. SKU values are uppercase and remain reserved after soft deletion. Only admins can list inactive products through `GET /products/admin`.
- Checkout accepts up to 100 distinct products with 1 to 1,000 units per line. A transaction conditionally decrements stock, snapshots server prices and stores the order. Arithmetic uses integer cents. If any line fails, the transaction rolls back.
- Fulfillment follows Pending -> Confirmed -> Processing -> Shipped -> Delivered. Customers can cancel their own unshipped orders strictly before 24 hours. Admins can cancel unshipped orders without that time limit. Cancellation restores stock transactionally. Delivered and Cancelled are final.
- All API JSON responses include success, message and data. Failures set data to null and may include errors keyed by field. HTTP 204 responses have no body. Common responses include 400 malformed JSON, 401 missing or invalid token, 403 wrong role, 404 unavailable resource, 409 state conflict, 422 invalid input and 429 throttling. Request IDs appear in `X-Request-Id`.
- Limits are 120 requests per minute per IP and 30 combined login, registration and refresh attempts per 15 minutes per IP. The counters are process-local. JSON bodies are limited to 32 KB.

## Logging

The API writes structured JSON to standard output with Pino. Set `LOG_LEVEL` to `trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent`. The default is `info` outside tests and `silent` in tests. Restart the API after changing the environment.

Match the response header `X-Request-Id` to `reqId` in the logs. The HTTP completion event includes method, matched route, status and duration in milliseconds. Requests that fail before matching a route omit the route. Service events include the actor ID after authentication. Order changes are recorded after transaction commit.

Use `docker compose logs -f api` to follow container output. Use constant messages and structured identifiers. Never pass a request body, raw exception text, credentials or tokens into a message. The logger strips configured sensitive fields and suppresses raw error details. Retention and forwarding are handled by the host. The admin creation command prints a one-time password directly to the operator, so keep that terminal output private.

## Tests and delivery

Run `npm test` or `npm run test:coverage` with the local replica set running. Open `coverage/index.html` for the report. Jest and Supertest cover authentication, authorization, category integrity, concurrency, rollback, stock restoration, security and documentation. Integration tests create randomly named databases prefixed with `riolabs_test_` and drop only their own database. Use a development instance. The Compose test service sets TEST_MONGO_HOST to its internal host.

GitHub Actions builds the containers on pushes and pull requests, checks the running API, runs the tests and uploads coverage. Successful pushes to main also produce a downloadable Docker image archive. Deployment to a hosting provider is not configured.

These local MongoDB configurations use no database authentication. Keep them isolated. For production use an authenticated replica set, TLS, managed secrets and a shared rate-limit store across instances.
