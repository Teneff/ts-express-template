import { app } from "./app.ts";
import { oidc } from "./oidc/config.ts";

/** All configuration, one section per concern. Every section is validated when this module loads. */
export const config = { app, oidc };
