---
name: teneff-express-conventions
description: Principles and conventions of the Teneff TypeScript + Express microservice template (Teneff/ts-express-template) and the services built from it. Use when adding or changing routes, middlewares, errors, configuration, logging, tests, Docker or tooling in such a service, or when reviewing a change to one.
---

# Teneff Express conventions

These are the principles of the [Teneff/ts-express-template](https://github.com/Teneff/ts-express-template) Express 5 microservice template. They apply to the template and to every service created from it. They are deliberate: follow them when writing code, and say so if a change needs to break one.

Paths below (`src/config.ts`, `src/errors/`...) are relative to the service's root. If the service you are working in has drifted from this layout, follow its existing structure and point out where it differs, rather than restructuring it unasked.

## Reference implementation

The template repository is the canonical example of every rule here. When unsure how a rule looks in code, read the matching file there instead of guessing:

- Wiring order: [`src/app.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/app.ts)
- Configuration section: [`src/config/app.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/config/app.ts), assembled in [`src/config/index.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/config/index.ts)
- Error class: [`src/errors/ValidationError.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/errors/ValidationError.ts)
- Error-to-status mapping: [`src/middlewares/errorHandler.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/middlewares/errorHandler.ts)
- Router: [`src/routes/health.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/routes/health.ts)
- Authentication middleware: [`src/middlewares/authenticate.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/middlewares/authenticate.ts), with its settings in [`src/config/oidc/`](https://github.com/Teneff/ts-express-template/blob/master/src/config/oidc/schema.ts)
- Graceful shutdown: [`src/index.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/index.ts)
- Logger: [`src/logger.ts`](https://github.com/Teneff/ts-express-template/blob/master/src/logger.ts)
- Docker image: [`Dockerfile`](https://github.com/Teneff/ts-express-template/blob/master/Dockerfile)
- Quality gate: [`package.json`](https://github.com/Teneff/ts-express-template/blob/master/package.json) scripts and [`.github/workflows/ci.yml`](https://github.com/Teneff/ts-express-template/blob/master/.github/workflows/ci.yml)

Install this skill into another project with `npx skills add Teneff/ts-express-template --skill teneff-express-conventions`, and refresh it with `npx skills update`.

## Stack

Node 24, TypeScript, Express 5, pino, zod, pnpm, Vitest + supertest, ESLint with Prettier as a plugin. Check `package.json` for current versions.

## Principles

### 1. The app is environment-agnostic

- **Never read `NODE_ENV` or branch on an environment name** (`development`, `production`, `staging`...). If behavior should differ between deployments, add a setting for _that behavior_ (for example `LOG_FORMAT`, not "pretty logs in development").
- **Defaults are the production-safe choice.** Local conveniences are opted into by values in `.env`, never by the code guessing where it runs.
- **All configuration lives in `src/config.ts`** (or the `src/config/` directory it grows into, see [Configuration structure](#configuration-structure)): zod schemas, validated once at startup, exported as the `config` const. Invalid values fail fast with a readable message. Never read `process.env` anywhere else.
- **Hardcoded values that could vary per deployment belong in config** (for example `BODY_LIMIT`, `SHUTDOWN_TIMEOUT_MS`), not inline in middleware.
- **Local dependencies** (databases, identity providers...) run from `compose.yaml` with `docker compose up -d`, and `.env` points at them. Bind their ports to `127.0.0.1`.
- **Environment files:** `.env` is committed and holds every non-secret variable. `.env.secret` is git-ignored and holds values that must not be committed. Both are loaded with `--env-file-if-exists` (`.env` first, `.env.secret` overrides it), and real environment variables win over both. The Docker image reads neither file.

#### Configuration structure

A service with only its own settings can keep a single `src/config.ts`. Once it talks to other systems (a database, an identity provider, other services), split it into a `src/config/` directory with **one module per concern**:

```text
src/config/
  index.ts          assembles the sections; exports `config`
  app.ts            the service's own settings (PORT, LOG_*, BODY_LIMIT...)
  mongo.ts          one module per dependency, named after it
  mailtrain.ts
  oauth/            a concern with a large schema gets a directory:
    schema.ts         its zod schema (and helpers such as list parsing)
    config.ts         parses it and builds the section
```

The template itself uses the directory, with `app.ts` and an `oidc/` section for its identity provider.

- **Each section module owns its variables.** It declares a zod schema for exactly the variables it needs, parses `process.env` with it at module scope, and exports a const named after the section (`export const mongo = {...}`). It builds that const by calling an exported `loadMongo(env)`, which the section's colocated test calls with its own environment. Its variables share a prefix (`MONGO_*`, `OAUTH_*`), except the service's own settings in `app.ts`.
- **Sections map flat env names to the shape their consumer expects**, in camelCase: `MONGO_RETRY_READS` becomes `mongo.options.retryReads`. Where the section is handed to a library or client, check it against that library's option type with `satisfies` (`satisfies MongoClientOptions`, `satisfies JwksRsa.Options`), so a renamed or mistyped option fails `pnpm typecheck`. Fixed values that are not deployment-specific (for example a client's retry policy) may sit in the section next to the parsed ones.
- **Parse into real types in the schema**, not at the call site: `z.coerce.number()`, `z.stringbool()`, `z.url()`, `z.enum([...])`, and a `transform` + `pipe` for comma-separated lists, with production-safe `.default(...)`s.
- **When a schema is shared or large**, move it into its own module (`oauth/schema.ts`) and combine it where needed (`z.intersection(oauthSchema, oauthJwtSchema)`), instead of repeating variables.
- **`src/config/index.ts` only assembles**: it imports every section and exports `config = { app, mongo, oauth, mailtrain }`. Everything else imports `config` from the directory index and reads its section (`config.mongo.url`); never import a section module or a raw `*_URL` variable directly, and never re-export env names.
- Every section is parsed when `src/config/index.ts` is imported, so a missing variable for any dependency stops the service at startup, not on first use.

### 2. TypeScript runs as-is: no build step

- Node strips types natively. `pnpm dev`, `pnpm start` and the Docker image all run `src/index.ts`. There is no `dist/` and no compile step.
- Therefore **only erasable syntax**: no `enum`, `namespace` or constructor parameter properties (`erasableSyntaxOnly` enforces it). Violations would crash the app at startup.
- **Import local files with the `.ts` extension** (`import { x } from "./x.ts"`) and use `import type` for type-only imports (`verbatimModuleSyntax`).
- `pnpm typecheck` is the only type gate (it never emits), so run it, or `pnpm check`, before finishing.
- Two TypeScript versions are installed on purpose, as the TypeScript team recommends: `@typescript/native` is TypeScript 7 and provides the `tsc` that `pnpm typecheck` runs; `typescript` is the TypeScript 6 compatibility package (`@typescript/typescript6`), needed only by typescript-eslint, which imports it by that name. Don't rename them or drop TypeScript 6 until typescript-eslint supports TypeScript 7.

### 3. Module-scope singletons, no factories

- `app`, `config`, `logger`, every router and every middleware is a **const defined in module scope**, not built by a `createX()` function that takes dependencies.
- State that must be shared and mutated lives in a tiny module of its own (`src/readiness.ts`: `isReady()` / `setReady()`), imported where needed. Tests reset it (`setReady(true)` in `afterEach`).
- Importing `app` loads config and creates the logger, so tests rely on `vitest.config.ts` (`LOG_LEVEL=silent`) to stay quiet.

### 4. Layout: one concern per directory

```text
src/
  index.ts          entry point: starts the server, handles graceful shutdown
  app.ts            wiring only: middlewares and routers, in order
  config/           configuration sections; index.ts exports `config`
  logger.ts         exports `logger`
  readiness.ts      readiness flag behind /ready
  routes/           routers (one module per router) + index.ts re-exports
  middlewares/      middlewares (one module per middleware) + index.ts re-exports
  errors/           error classes + index.ts re-exports
  auth/             identity provider and role resolution, used by the authentication middleware
  testing/          test-only helpers; excluded from coverage and the Docker image
```

- `app.ts` contains no handlers or settings, only `app.use(...)` in order: request logger, body parser, routers, `notFoundHandler`, `errorHandler` last.
- Each directory has an `index.ts` that re-exports its modules; import from the directory index.
- Tests are colocated as `*.test.ts`, one test file per module.

### 5. File naming

- A file exporting a class is named exactly like the class, in PascalCase: `ValidationError.ts`.
- Every other file is camelCase: `errorHandler.ts`, `requestLogger.ts`. Never kebab-case.
- Case-only renames: on case-insensitive file systems (the macOS default), use a two-step `git mv` via a temporary name.

### 6. Errors describe what happened; the handler decides the status

- Error classes live in `src/errors/`, extend `Error`, and say **what happened**, never a status code (`NotFoundError`, not `HttpError(404)`).
- Each class sets `override readonly name = "<ClassName>"` and a **fixed, descriptive message** in its constructor, so logs are meaningful. The constructor takes only `ErrorOptions`; attach the underlying error as `cause`:

  ```ts
  export class ConflictError extends Error {
    override readonly name = 'ConflictError'

    constructor(options?: ErrorOptions) {
      super('The request conflicts with the current state of a resource', options)
    }
  }
  ```

- Messages are fixed on purpose: the client gets the class's generic message, never per-request details (such as which field failed validation). Those details travel in `cause`. Don't add a `message` or `details` parameter to an error class.
- **`src/middlewares/errorHandler.ts` owns the mapping** from error class to status in the single `statusByError` table (`instanceof`, first match wins, so subclasses inherit their parent's status).
- Mapped errors send their message to the client. Errors from Express itself and its body parser (`http-errors`) keep their own status and message only when they are flagged `expose: true` (client errors such as malformed JSON or an oversized body). **Anything else is a generic 500** whose message is hidden from the client and logged with its stack.
- Error responses always have the shape `{ "error": { "message": "..." } }` and nothing else. Metadata such as the request ID goes in headers, never in the body.

#### Signaling a failure from a handler

- **Throw; never build an error response inline.** Route handlers don't call `res.status(4xx).json(...)`. They `throw` one of the error classes and let `errorHandler` pick the status and body.
- Express 5 forwards both synchronous throws and rejected promises from `async` handlers to the error handler, so don't wrap handlers in `try`/`catch` or call `next(err)` just to propagate errors. Wrap an error only to translate it into a domain error, passing the original as `cause`.

#### Authentication and authorization

- **Authentication is a middleware**, never code inside route handlers: a module-scope const in `src/middlewares/` that verifies credentials, stores the result on `res.locals`, and throws `UnauthorizedError` (401) when they are missing or invalid.
- Mount it in `src/app.ts` in front of the routers it protects, after `healthRouter`, so `/health` and `/ready` stay unauthenticated.
- Permission checks throw `ForbiddenError` (403). Keep them in a middleware when they depend only on the route, and in the handler when they depend on the loaded resource.
- Secrets used for verification (keys, client secrets) are settings in the configuration, with their local values in `.env.secret`.
- The template's `authenticate` verifies OpenID Connect access tokens with `jose`. It stores `{ subject, roles, claims }` on `res.locals.auth`. `roles` are the service's own roles, mapped from the provider's by `OIDC_ROLE_MAPPING`, so check those and never provider group names. A token that is invalid is a 401. A provider whose keys can't be fetched is the service's failure, so that propagates as a 500.
- Because `authenticate` is mounted in front of the routers it protects, unknown routes return 401 to anonymous callers and 404 only to authenticated ones. Add public routes before it in `src/app.ts`.
- Tests don't call the provider: they sign tokens with `src/testing/oidc.ts` and stub the JWKS endpoint.

#### Validating request input

- Validate `req.body`, `req.params` and `req.query` with zod **inside the handler**, using a schema defined in module scope next to the router. Don't add a validation middleware or a `validate(schema)` helper.
- On failure, throw `ValidationError` with the `ZodError` as its `cause`. Use the parsed data afterwards, not the raw request:

  ```ts
  const createItemBody = z.object({ name: z.string().min(1) })

  itemsRouter.post('/items', async (req, res) => {
    const result = createItemBody.safeParse(req.body)
    if (!result.success) {
      throw new ValidationError({ cause: result.error })
    }
    const item = await createItem(result.data)
    res.status(201).json(item)
  })
  ```

### 7. Logging

- pino via `src/logger.ts`; `LOG_FORMAT` selects `json` (default) or `pretty` (needs the `pino-pretty` devDependency, which is absent from the Docker image and fails fast with a clear message).
- Secrets are redacted (`authorization`, `cookie`, `set-cookie`). Health and readiness requests are not logged. 4xx logs at `warn`, 5xx at `error`.
- **Request IDs:** `requestLogger` reuses a valid incoming `X-Request-Id` (1–128 of `[\w.:-]`) or generates a UUID. It returns the ID in the `X-Request-Id` header of every response, errors included; response bodies never contain it. Every log line of the request has it as `req.id`. Use `req.id` instead of generating other correlation IDs, and forward it as `X-Request-Id` when calling other services.

### 8. Operability

- `/health` is liveness, `/ready` is readiness (`503` once `setReady(false)` is called). Extend `isReady` with dependency checks rather than adding endpoints.
- Shutdown on SIGTERM/SIGINT: mark not ready, stop accepting connections, let in-flight requests finish, force exit after `SHUTDOWN_TIMEOUT_MS`.
- Docker: a multi-stage `Dockerfile` ships production dependencies and `src/`, runs as the `node` user, has a `HEALTHCHECK`, and starts with `node` directly (not via a package manager) so signals reach the app.
- **Edge concerns belong to the gateway or ingress in front of the service**, not to the app: TLS, security headers, CORS and rate limiting. Don't add `helmet`, `cors`, `express-rate-limit` or similar middleware; if a deployment lacks them, configure them in the gateway.

### 9. Tooling and quality gate

- **pnpm**, pinned by `packageManager` and run through Corepack. No other package manager.
- **ESLint** (flat config) from the shared [`@teneff/eslint-config`](https://www.npmjs.com/package/@teneff/eslint-config) package: `eslint.config.js` only adds global ignores to its `node()` config. It brings typescript-eslint strict type-checked rules, `@vitest/eslint-plugin`, `@eslint/json`, `@eslint/markdown` and `eslint-plugin-yml`. Change rules in the shared package; override one in `eslint.config.js`, after `node()`, only when it is specific to the service. **Prettier** runs inside ESLint through `eslint-plugin-prettier`: formatting differences are lint errors, and `pnpm lint:fix` (or saving in VS Code) formats. There are no separate Prettier scripts. `.prettierrc` points at the package's shared Prettier config (`@teneff/eslint-config/prettierrc.json`): no semicolons, single quotes, 100-character lines, sorted imports (Node built-ins, packages, then relative) and a sorted `package.json`.
- `pnpm check` = typecheck + lint (including formatting) + tests. It is what CI runs. It must pass before you finish.
- Markdown is linted too: give every fenced code block a language.

## Checklists

**Add a route:** create `src/routes/<name>.ts` exporting `<name>Router = Router()` defined in module scope, validate any request input with zod inside the handler, signal failures by throwing error classes, re-export it from `src/routes/index.ts`, `app.use` it in `src/app.ts` before `notFoundHandler`, add a test, update the README endpoints table.

**Add a middleware:** create `src/middlewares/<name>.ts` exporting a module-scope const, re-export from `src/middlewares/index.ts`, wire it in `src/app.ts` in the right order, add `<name>.test.ts`.

**Add authentication:** create the middleware in `src/middlewares/` that throws `UnauthorizedError`, add its settings to a configuration section (secrets in `.env.secret`), wire it in `src/app.ts` after `healthRouter` and before the protected routers, test both the 401 and the authenticated path, and document it in the README.

**Add a failure type:** create `src/errors/<ClassName>.ts` following the pattern above, export it from `src/errors/index.ts`, add one row to `statusByError`, add tests, update the README errors table.

**Add a setting:** add it to the schema in `src/config.ts` (or to its section's schema in `src/config/`; a setting for a new dependency gets a new section module wired into `src/config/index.ts`) with a production-safe default, add it to `.env` if it has a sensible local value (secrets go in `.env.secret`, never in `.env`), cover it in the configuration's test (`src/config.test.ts`, or the section's `.test.ts`), document it in the README configuration table.

## Workflow

- Commit each logical change on its own with a meaningful message (subject plus a body explaining _why_). Split unrelated changes.
- Run `pnpm check` before committing. If you touched the `Dockerfile` or anything it copies, also build and run the image: it should serve `/`, report healthy, and exit 0 on `docker stop`.
- Update the README whenever you change behavior, configuration, scripts or layout. This includes its endpoints, errors and configuration tables.
