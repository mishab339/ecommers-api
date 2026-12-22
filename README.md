# RioLabs E-commerce REST API

Run all commands from the project root. Choose one setup below.

## Configure the environment

Copy `.env.example` to `.env` on first setup. Set `JWT_SECRET` to a random value of at least 32 characters. Keep this file private. With Node.js installed, generate a secret using

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

## Option 1 - Docker Compose

With Docker and Compose v2 installed, start the API and MongoDB together. Compose configures the replica set automatically.

```sh
docker compose up -d --build --wait
```

Stop the services with `docker compose down`.

## Option 2 - Local Node.js

Use Node.js 22 and set `MONGODB_URI` in `.env` to your MongoDB Atlas or replica set connection string. Order transactions require a replica set. The example URI assumes one named `rs0` is already running on port 27018.

```sh
npm ci
npm run dev
```

## Verify and sign in

Open [Health](http://localhost:3000/api/v1/health) and check that `data.status` is `ok`. Open [Swagger UI](http://localhost:3000/docs/) to try the endpoints.

For admin access, run the matching command once in a second terminal and save the generated password.

- Docker — `docker compose exec api node dist/modules/users/create-admin.js admin@example.com`
- Local — `npm run admin:create -- admin@example.com`

In Swagger, use `POST /auth/login` and paste `data.accessToken` into **Authorize**.
