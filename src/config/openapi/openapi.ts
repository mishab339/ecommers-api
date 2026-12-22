import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { parse, stringify } from "yaml";
import { components } from "@/config/openapi/openapi.schemas";

const routeFiles = [
  "../../app",
  "../../modules/auth/auth.routes",
  "../../modules/users/user.routes",
  "../../modules/categories/category.routes",
  "../../modules/products/product.routes",
  "../../modules/orders/order.routes",
];

const paths: Record<string, Record<string, unknown>> = {};
for (const file of routeFiles) {
  const source = readFileSync(
    join(__dirname, file + extname(__filename)),
    "utf8",
  );
  const comments = source.matchAll(
    /\/\*\*\s*\*\s*@openapi\s*\r?\n([\s\S]*?)\*\//g,
  );
  for (const [, comment] of comments) {
    const yaml = comment.replace(/^[ \t]*\* ?/gm, "");
    const routes: Record<string, Record<string, unknown>> = parse(yaml);
    for (const [path, operations] of Object.entries(routes)) {
      paths[path] ??= {};
      for (const [method, operation] of Object.entries(operations)) {
        if (!path.startsWith("/") || method in paths[path]) {
          throw new Error(
            `Invalid or duplicate OpenAPI operation ${method} ${path} in ${file}`,
          );
        }
        paths[path][method] = operation;
      }
    }
  }
}

const errors = {
  Unauthorized: "Missing, expired or invalid credentials",
  Forbidden: "Insufficient permissions",
  NotFound: "Resource not found",
  Conflict: "The request conflicts with the current resource state",
  InvalidInput: "Invalid input",
  RateLimited: "Too many requests",
  Failure: "Request failed",
};

const responses = Object.fromEntries(
  Object.entries(errors).map(([name, description]) => [
    name,
    {
      description,
      content: {
        "application/json": { schema: { $ref: "#/components/schemas/Error" } },
      },
    },
  ]),
);

export const openApi = {
  openapi: "3.0.3",
  info: {
    title: "RioLabs E-commerce API",
    version: "1.0.0",
    description:
      "Log in and paste data.accessToken into Authorize. Replace sample IDs with IDs from the API.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    ...components,
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    responses,
  },
  paths,
};

export const openApiYaml = stringify(openApi, { aliasDuplicateObjects: false });
