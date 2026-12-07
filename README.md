# ts-express-template

Template for an HTTP microservice using TypeScript and Express.

- **Runtime:** Node.js 24 (runs the `.ts` sources directly via native type stripping — there is no build step)
- **Framework:** Express 5
- **Config:** environment variables validated with [zod](https://zod.dev), `.env` and `.env.secret` files via `--env-file-if-exists`
- **Logging:** [pino](https://getpino.io) + pino-http (JSON or pretty, chosen by `LOG_FORMAT`)
- **Tooling:** pnpm, TypeScript 7 (native compiler), ESLint with the shared [@teneff/eslint-config](https://www.npmjs.com/package/@teneff/eslint-config) (typescript-eslint, @eslint/json, @eslint/markdown, eslint-plugin-yml, Prettier through eslint-plugin-prettier), Vitest + supertest
- **Ops:** health/readiness endpoints, graceful shutdown, multi-stage Docker image, GitHub Actions CI

## Getting started

```sh
corepack enable          # uses the pnpm version pinned in package.json
pnpm install
pnpm dev
```

### Local dependencies

[`compose.yaml`](compose.yaml) runs the services the app depends on locally:

| Service              | Address                 | Purpose                                                                                             |
| -------------------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `mock-oauth2-server` | `http://localhost:9080` | OpenID Connect provider ([navikt/mock-oauth2-server](https://github.com/navikt/mock-oauth2-server)) |

```sh
docker compose up -d     # start them
docker compose down      # stop them
```

The mock provider issues a token to any client. Each token has the `ts-express-template` audience and the provider roles `idp-admins` and `idp-users`:

```sh
curl -s -d grant_type=client_credentials -d client_id=dev -d client_secret=dev \
  http://localhost:9080/default/token
```

## Scripts

| Script              | Description                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm dev`          | Run `src/index.ts` with `node --watch`, loading `.env` and `.env.secret`                            |
| `pnpm start`        | Run `src/index.ts` once, loading `.env` and `.env.secret`                                           |
| `pnpm typecheck`    | Type-check sources, tests and config files                                                          |
| `pnpm lint`         | Lint and check formatting of TS, JSON, Markdown and YAML with ESLint (`lint:fix` to fix and format) |
| `pnpm test`         | Run tests once (`test:watch`, `test:coverage`)                                                      |
| `pnpm check`        | typecheck + lint + tests — what CI runs                                                             |
| `pnpm docker:build` | Build the Docker image                                                                              |
| `pnpm docker:run`   | Run the Docker image on port 3000                                                                   |

## Configuration

All configuration comes from environment variables, validated at startup by the sections in [`src/config/`](src/config/), one per concern. The process exits with a readable error if a value is invalid.

The app is environment-agnostic: it never reads `NODE_ENV` or branches on an environment name. Every behavior that should differ between deployments has its own setting, and the defaults are the production-safe choice.

| Variable              | Default | Description                                                                    |
| --------------------- | ------- | ------------------------------------------------------------------------------ |
| `PORT`                | `3000`  | HTTP port                                                                      |
| `LOG_LEVEL`           | `info`  | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`                   |
| `LOG_FORMAT`          | `json`  | `json` (newline-delimited) or `pretty` (needs the `pino-pretty` devDependency) |
| `BODY_LIMIT`          | `100kb` | Max request body size, e.g. `100kb` or `1mb`                                   |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Max time to wait for in-flight requests on SIGTERM/SIGINT                      |

### OpenID Connect

The service accepts access tokens issued by one OpenID Connect provider (see [Authentication](#authentication)). Configure the provider in **one** of two ways; setting neither, or both, stops the service at startup:

- **Discovery:** set `OIDC_DISCOVERY_URL`. The service reads the issuer and JWKS URI from the provider's discovery document once at startup, and doesn't start if it can't.
- **Explicit:** set `OIDC_ISSUER` and `OIDC_JWKS_URI`. Nothing is fetched at startup. Use it when the provider has no discovery document, or when the service reaches the provider at a different address than the one in its tokens' `iss` claim.

| Variable             | Default | Description                                                                                                     |
| -------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `OIDC_DISCOVERY_URL` |         | URL of the provider's discovery document (`.../.well-known/openid-configuration`)                               |
| `OIDC_ISSUER`        |         | Expected `iss` claim, instead of discovery                                                                      |
| `OIDC_JWKS_URI`      |         | URL of the provider's signing keys, instead of discovery                                                        |
| `OIDC_AUDIENCE`      |         | **Required.** Accepted `aud` values, comma-separated                                                            |
| `OIDC_ALGORITHMS`    | `RS256` | Accepted signing algorithms, comma-separated (asymmetric only: `RS*`, `PS*`, `ES*`, `EdDSA`, `Ed25519`)         |
| `OIDC_ROLES_CLAIM`   | `roles` | Claim holding the provider's roles: a claim name, or a dot path into nested claims such as `realm_access.roles` |
| `OIDC_ROLE_MAPPING`  |         | Comma-separated `providerRole:appRole` pairs. Empty: provider roles are used as they are (see [Roles](#roles))  |

### Environment files

`pnpm dev` and `pnpm start` load two optional files with `--env-file-if-exists`. Later sources win, and variables already set in the real environment always win over both files:

1. [`.env`](.env) — **committed**; holds every non-secret variable, so it documents the available settings and their local values (pretty debug logs).
2. `.env.secret` — **git-ignored**; put values that must not be stored in the repository here (for example credentials), in the same `KEY=value` format.

The Docker image reads neither file — pass variables with `docker run -e` or your orchestrator.

## Endpoints

| Method | Path      | Description                                                        |
| ------ | --------- | ------------------------------------------------------------------ |
| GET    | `/`       | Hello world                                                        |
| GET    | `/health` | Liveness — the process is up                                       |
| GET    | `/ready`  | Readiness — `503` while shutting down or when `isReady()` is false |
| GET    | `/me`     | The caller's subject and roles. **Requires an access token**       |

Every route except `/`, `/health` and `/ready` requires an access token (see [Authentication](#authentication)). Errors are returned as `{ "error": { "message": "..." } }`. Unknown routes return a `404` to authenticated callers and a `401` to everyone else, so the API's routes aren't revealed to anonymous callers. Every response carries an `X-Request-Id` header (see [Request IDs](#request-ids)).

## Errors

Throw errors that describe **what happened**, not which HTTP status to send. The error classes live in [`src/errors/`](src/errors/), and each one extends `Error`. Each class sets its own `name` and a fixed, descriptive `message`, so the log shows what happened (for example `NotFoundError: The requested resource was not found`). The constructor takes only `ErrorOptions`, so pass the underlying error as `cause`:

```ts
export class ConflictError extends Error {
  override readonly name = "ConflictError";

  constructor(options?: ErrorOptions) {
    super(
      "The request conflicts with the current state of a resource",
      options,
    );
  }
}

throw new ConflictError({ cause: dbError });
```

| Error               | Status | Message                                                        |
| ------------------- | ------ | -------------------------------------------------------------- |
| `ValidationError`   | `400`  | The request contains invalid data                              |
| `UnauthorizedError` | `401`  | The request lacks valid authentication credentials             |
| `ForbiddenError`    | `403`  | The authenticated client is not allowed to perform this action |
| `NotFoundError`     | `404`  | The requested resource was not found                           |
| `ConflictError`     | `409`  | The request conflicts with the current state of a resource     |

The error handler in [`src/middlewares/errorHandler.ts`](src/middlewares/errorHandler.ts) decides the response. It holds a single `statusByError` table that maps error classes to status codes:

- **Mapped errors** are expected failures. Their message is sent to the client. Matching uses `instanceof`, so a subclass such as `class UserNotFoundError extends NotFoundError` gets its parent's status.
- **Errors from Express and its body parser**, such as malformed JSON or an oversized body, keep the status they carry.
- **Anything else** returns a generic `500`. The message is hidden from the client, and the error is logged with its stack.

To add a new kind of failure, create a class in `src/errors/` following the same pattern, export it from `src/errors/index.ts`, and add it to `statusByError`.

### Authentication and authorization

The template doesn't choose an authentication method, but it fixes where one goes. Authentication is a **middleware** in `src/middlewares/`, never code inside route handlers. It verifies the credentials, stores the result on `res.locals`, and throws `UnauthorizedError` (401) when they are missing or invalid. Checks of what an authenticated client may do throw `ForbiddenError` (403). Mount the middleware in [`src/app.ts`](src/app.ts) in front of the routers it protects, after the health routes so `/health` and `/ready` stay open to the orchestrator.

## Authentication

The service accepts OAuth 2.0 access tokens (JWTs) issued by one OpenID Connect provider, configured with the `OIDC_*` variables (see [OpenID Connect](#openid-connect)). Callers send them as `Authorization: Bearer <token>`.

The [`authenticate`](src/middlewares/authenticate.ts) middleware is mounted in [`src/app.ts`](src/app.ts) after the public routes, so every router after it is protected. For each request it:

1. Verifies the token's signature with the provider's keys ([jose](https://github.com/panva/jose) fetches them from the JWKS URI on first use and caches them).
2. Checks that the token comes from the provider (`iss`), is meant for this service (`OIDC_AUDIENCE`), is signed with an allowed algorithm (`OIDC_ALGORITHMS`), has a subject (`sub`) and an expiry (`exp`), and hasn't expired.
3. Stores the caller on `res.locals.auth`: `subject` (the `sub` claim), `roles` (see [Roles](#roles)) and all `claims`.

A missing or invalid token is a `401` (`UnauthorizedError`). If the provider's keys can't be fetched, the request fails with a `500`, because the fault is the service's, not the caller's.

In discovery mode, the provider is resolved before the server starts. If the discovery document can't be fetched, the service exits instead of running without authentication.

### Roles

The service has its own roles, separate from how groups are named in the provider:

- `OIDC_ROLES_CLAIM` names the claim holding the provider's roles: a claim name (`roles`, or a namespaced claim such as `https://example.com/roles`), or a dot path into nested claims (`realm_access.roles`). The claim can be an array or a space- or comma-separated string. A token without it has no roles.
- `OIDC_ROLE_MAPPING` maps provider roles to the service's roles with `providerRole:appRole` pairs, for example `idp-admins:admin,idp-admins:user,idp-users:user`. A provider role can map to several app roles. Provider roles the mapping doesn't list grant nothing.
- Without a mapping, provider roles are used as they are.

Check roles with `res.locals.auth.roles` and throw `ForbiddenError` when a role is missing: in a middleware when the check depends only on the route, in the handler when it depends on the loaded resource.

### Trying it locally

Start the [mock provider](#local-dependencies) and the service, then call `/me` with a token:

```sh
docker compose up -d
pnpm dev

TOKEN=$(curl -s -d grant_type=client_credentials -d client_id=dev -d client_secret=dev \
  http://localhost:9080/default/token | node -p 'JSON.parse(require("fs").readFileSync(0)).access_token')
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/me
# {"subject":"dev","roles":["admin","user"]}
```

Tests don't need the provider: [`src/testing/oidc.ts`](src/testing/oidc.ts) signs tokens with a key generated per test run and serves its public key in place of the JWKS endpoint.

## Request IDs

Every request gets an ID, which ties together what the client sees and what the service logged:

- If the request arrives with an `X-Request-Id` header, the service **reuses** it. The gateway in front of the service, or the service calling this one, sets it so a single ID follows the request across services. To keep logs and headers clean, only IDs of 1–128 letters, digits, `_`, `-`, `.` and `:` are reused.
- Otherwise the service **generates** a UUID.
- The ID is returned in the `X-Request-Id` header of every response, errors included. Response bodies never contain it.
- Every log line of the request has it as `req.id`.

**Tracing a failed request:** a client that gets an error reports the `X-Request-Id` header of that response, for example:

```http
HTTP/1.1 500 Internal Server Error
X-Request-Id: 0f8e3c1a-5b2d-4c6e-9a7f-1d2e3f4a5b6c
Content-Type: application/json; charset=utf-8

{"error":{"message":"Internal Server Error"}}
```

Search the logs for that `req.id` to find the request, including the stack of a `500`. With JSON logs:

```sh
grep '"id":"0f8e3c1a-5b2d-4c6e-9a7f-1d2e3f4a5b6c"' service.log
```

In a log platform, filter on the `req.id` field. When calling another service, forward the ID by sending `X-Request-Id: <req.id>`, so that service logs the same ID.

The ID is generated in [`src/middlewares/requestLogger.ts`](src/middlewares/requestLogger.ts) (pino-http's `genReqId`).

## Project layout

```text
src/
  index.ts           entry point: config, logger, server, graceful shutdown
  app.ts             the Express app, exported as `app` (tests use it without listening)
  config/            environment schemas, one module per concern; index.ts exports `config`
  logger.ts          exports the pino `logger`
  routes/            routers: /health, /ready, / and /me
  auth/              OIDC provider resolution and role mapping
  readiness.ts       readiness flag behind /ready (set to false during shutdown)
  errors/            error classes describing what went wrong
  middlewares/       request logger, body parser, authentication, 404 and error handlers
  testing/           test helpers (signing test tokens); not shipped in the Docker image
  *.test.ts          tests, colocated with sources
```

### Writing TypeScript for native type stripping

Node runs the sources directly — in `pnpm dev`, `pnpm start` and the Docker image — so:

- Import local files with the `.ts` extension (`import { x } from "./x.ts"`) (Node does not resolve extensionless imports).
- Use `import type` for type-only imports.
- Only erasable syntax is allowed: no `enum`, `namespace` or constructor parameter properties. The compiler enforces this (`erasableSyntaxOnly`).

### Two TypeScript versions

`pnpm typecheck` runs `tsc` from **TypeScript 7** (the native compiler), installed under the `@typescript/native` alias. The `typescript` package is **TypeScript 6** (`@typescript/typescript6`), kept only because typescript-eslint imports the classic JavaScript compiler API, which TypeScript 7.0 doesn't ship. This is the side-by-side setup [recommended by the TypeScript team](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). [`pnpm-workspace.yaml`](pnpm-workspace.yaml) allows typescript-eslint's optional `@typescript/native` peer (which asks for 7.1+) to be 7.0. Once typescript-eslint supports TypeScript 7, the TypeScript 6 package can go.

In VS Code, the recommended **TypeScript (Native Preview)** extension (`TypeScriptTeam.native-preview`) makes the editor use TypeScript 7 as well.

## Docker

```sh
pnpm docker:build
pnpm docker:run
```

The [`Dockerfile`](Dockerfile) is multi-stage: it installs production dependencies in one stage and ships them with `src/` on `node:24-alpine`, with no compile step, running as the unprivileged `node` user with a `HEALTHCHECK` on `/health`. The app is started with `node src/index.ts` directly so it receives `SIGTERM` and shuts down gracefully.

`pnpm docker:run` points the container at the [mock provider](#local-dependencies) in explicit mode. Tokens from the mock say `iss=http://localhost:9080/default`, but the container reaches the provider at `host.docker.internal`, so the issuer and the JWKS URI are set separately rather than discovered.

### Behind a gateway

The service is meant to run behind a gateway or ingress, which handles the concerns that are the same for every service: TLS termination, security headers, CORS and rate limiting. The app deliberately has no middleware for them (no `helmet`, `cors` or rate limiter), so configure them in the gateway rather than in each service. The gateway should also set an `X-Request-Id` header on incoming requests, which the service reuses (see [Request IDs](#request-ids)).

## AI assistants

The principles behind this template — environment-agnostic configuration, running TypeScript without a build, module-scope singletons, error handling, file naming and the directory layout — are written up as an AI agent skill in [`.agents/skills/teneff-express-conventions/SKILL.md`](.agents/skills/teneff-express-conventions/SKILL.md). It is also the quickest summary of the conventions for human contributors.

To use the skill in a service built from this template, install it with the [`skills`](https://github.com/vercel-labs/skills) CLI. It links back to this repository as the reference implementation.

```bash
npx skills add Teneff/ts-express-template --skill teneff-express-conventions
npx skills update   # pull later changes
```

## Debugging (VS Code)

Launch configurations in [`.vscode/launch.json`](.vscode/launch.json):

- **Launch dev server** — runs `pnpm dev` with the debugger attached
- **Debug all tests** — runs the whole Vitest suite
- **Debug current test file** — runs only the open test file

All three run on Node 24 (`runtimeVersion`), whatever your default `node` is. This requires Node 24 to be installed through nvm, nvs or fnm.

## License

MIT
