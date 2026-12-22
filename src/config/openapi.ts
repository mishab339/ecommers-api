import { statuses } from "../modules/orders/order.model";

type Schema = Record<string, unknown>;
const text = { type: "string" };
const number = { type: "number" };
const integer = { type: "integer" };
const boolean = { type: "boolean" };
const id = {
  ...text,
  pattern: "^[0-9a-fA-F]{24}$",
  example: "64a123456789abcdef123456",
};
const price = { ...number, minimum: 0, maximum: 10000000, multipleOf: 0.01 };
const status = { ...text, enum: statuses };
const ref = (name: string) => ({ $ref: "#/components/schemas/" + name });
const array = (items: Schema) => ({ type: "array", items });
const object = (properties: Schema, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  ...(required.length ? { required } : {}),
});

const json = (schema: Schema) => ({ "application/json": { schema } });
const credentials = {
  email: { ...text, format: "email", example: "customer@example.com" },
  password: {
    ...text,
    format: "password",
    minLength: 8,
    description: "Maximum 72 UTF-8 bytes",
  },
};
const name = { ...text, minLength: 1, maxLength: 100 };
const user = {
  id,
  name,
  email: credentials.email,
  role: { ...text, enum: ["customer", "admin"] },
};
const category = {
  name: { ...name, maxLength: 120 },
  parentId: { ...id, nullable: true, example: null },
};
const product = {
  name: { ...name, maxLength: 160 },
  sku: { ...text, maxLength: 64, example: "PHONE-01" },
  description: { ...text, maxLength: 3000 },
  price: { ...price, minimum: 0.01, example: 100 },
  salePrice: { ...price, nullable: true, example: 85 },
  stock: { ...integer, minimum: 0, maximum: 100000000, example: 5 },
  categoryId: id,
  status: { ...text, enum: ["active", "inactive"] },
};
const line = {
  productId: id,
  quantity: { ...integer, minimum: 1, maximum: 1000 },
};
const schemas = {
  Error: object(
    {
      success: { type: "boolean", enum: [false] },
      message: text,
      data: { type: "object", nullable: true },
      errors: { type: "object", additionalProperties: array(text) },
    },
    ["success", "message", "data"],
  ),
  Category: object({ id, ...category }),
  TreeNode: object({ id, ...category, children: array(ref("TreeNode")) }),
  Product: object({ _id: id, ...product, effectivePrice: price }),
  Order: object({
    _id: id,
    customerId: id,
    status,
    total: number,
    createdAt: { ...text, format: "date-time" },
    items: array(
      object({
        ...line,
        sku: text,
        name: text,
        unitPrice: number,
        subtotal: number,
      }),
    ),
  }),
};
const paging = {
  page: { ...integer, minimum: 1, default: 1 },
  limit: { ...integer, minimum: 1, maximum: 100, default: 20 },
};
const filters = {
  ...paging,
  search: text,
  categoryId: { ...id, description: "Includes all descendants" },
  minPrice: number,
  maxPrice: number,
  sort: { ...text, enum: ["newest", "price", "-price", "name", "-name"] },
};
const page = (key: string, item: Schema) =>
  object({ [key]: array(item), page: integer, limit: integer, total: integer });
const paths: Record<string, Record<string, unknown>> = {};

function endpoint(
  method: string,
  path: string,
  summary: string,
  access: "Public" | "Customer" | "Admin" | "Authenticated",
  response: Schema | null,
  body?: Schema,
  query: Schema = {},
) {
  const code =
    method === "post" &&
    !["/auth/login", "/auth/refresh", "/auth/logout"].includes(path)
      ? 201
      : response
        ? 200
        : 204;
  const parameters = Object.entries(query).map(([name, schema]) => ({
    name,
    in: "query",
    schema,
    required: false,
  }));
  if (path.includes("{id}")) {
    parameters.push({ name: "id", in: "path", schema: id, required: true });
  }
  paths[path] ??= {};
  paths[path][method] = {
    tags: [path.split("/")[1]],
    summary,
    description: "Access: " + access,
    security: access === "Public" ? [] : [{ bearerAuth: [] }],
    parameters,
    ...(body
      ? {
          requestBody: {
            required: true,
            content: json({ ...body, additionalProperties: false }),
          },
        }
      : {}),
    responses: {
      [code]: {
        description: summary,
        ...(response
          ? {
              content: json(
                object({
                  success: { type: "boolean", enum: [true] },
                  message: text,
                  data: response,
                }),
              ),
            }
          : {}),
      },
      default: {
        description:
          "Invalid request, authorization error, conflict or service failure",
        content: json(ref("Error")),
      },
    },
  };
}

endpoint(
  "get",
  "/health",
  "Check API liveness",
  "Public",
  object({ status: text }),
);
endpoint(
  "post",
  "/auth/register",
  "Register a customer",
  "Public",
  object({ user: object(user) }),
  object({ name, ...credentials }),
);
const tokens = object({
  accessToken: text,
  refreshToken: text,
  tokenType: text,
  expiresIn: integer,
  refreshExpiresAt: { ...text, format: "date-time" },
});
endpoint(
  "post",
  "/auth/login",
  "Start a seven-day session with a 15-minute access token",
  "Public",
  tokens,
  object(credentials),
);
endpoint(
  "post",
  "/auth/refresh",
  "Exchange a one-use refresh token for a new pair",
  "Public",
  tokens,
  object({ refreshToken: { ...text, minLength: 64, maxLength: 64 } }),
);
endpoint(
  "post",
  "/auth/logout",
  "Revoke this session and both tokens",
  "Authenticated",
  null,
);
endpoint(
  "get",
  "/auth/me",
  "Read your profile",
  "Authenticated",
  object({ user: object(user) }),
);
endpoint(
  "get",
  "/users",
  "List accounts",
  "Admin",
  page("users", object({ ...user, isActive: boolean })),
  undefined,
  paging,
);
endpoint(
  "patch",
  "/users/{id}/status",
  "Activate or deactivate an account",
  "Admin",
  object({ user: object({ id, isActive: boolean }) }),
  object({ isActive: boolean }),
);

const categoryResult = object({ category: ref("Category") });
endpoint(
  "get",
  "/categories",
  "List categories",
  "Public",
  object({ categories: array(ref("Category")) }),
);
endpoint(
  "get",
  "/categories/tree",
  "Get the full hierarchy",
  "Public",
  object({ categories: array(ref("TreeNode")) }),
);
endpoint(
  "post",
  "/categories",
  "Create a category",
  "Admin",
  categoryResult,
  object(category, ["name"]),
);
endpoint(
  "patch",
  "/categories/{id}",
  "Rename or reparent a category",
  "Admin",
  categoryResult,
  { ...object(category, []), minProperties: 1 },
);
endpoint(
  "delete",
  "/categories/{id}",
  "Remove an empty category",
  "Admin",
  null,
);

const productResult = object({ product: ref("Product") });
endpoint(
  "get",
  "/products",
  "Search active products",
  "Public",
  page("products", ref("Product")),
  undefined,
  filters,
);
endpoint(
  "get",
  "/products/admin",
  "Include inactive products",
  "Admin",
  page("products", ref("Product")),
  undefined,
  filters,
);
endpoint(
  "get",
  "/products/{id}",
  "Read an active product",
  "Public",
  productResult,
);
endpoint(
  "post",
  "/products",
  "Create a product",
  "Admin",
  productResult,
  object(product, ["name", "sku", "price", "stock", "categoryId"]),
);
endpoint(
  "patch",
  "/products/{id}",
  "Update a product",
  "Admin",
  productResult,
  { ...object(product, []), minProperties: 1 },
);
endpoint("delete", "/products/{id}", "Soft-delete a product", "Admin", null);

const orderResult = object({ order: ref("Order") });
endpoint(
  "post",
  "/orders",
  "Check out with distinct product IDs",
  "Customer",
  orderResult,
  object({ items: { ...array(object(line)), minItems: 1, maxItems: 100 } }),
);
endpoint(
  "get",
  "/orders",
  "List your orders or all orders as admin",
  "Authenticated",
  page("orders", ref("Order")),
  undefined,
  paging,
);
endpoint(
  "get",
  "/orders/{id}",
  "Read an accessible order",
  "Authenticated",
  orderResult,
);
endpoint(
  "patch",
  "/orders/{id}/status",
  "Advance or cancel an order",
  "Admin",
  orderResult,
  object({ status }),
);
endpoint(
  "patch",
  "/orders/{id}/cancel",
  "Cancel before shipment and within 24 hours",
  "Customer",
  orderResult,
);

export const openApi = {
  openapi: "3.0.3",
  info: {
    title: "RioLabs E-commerce API",
    version: "1.0.0",
    description:
      "Log in, copy data.accessToken and paste it into Authorize. Replace example IDs with IDs returned by the API.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    schemas,
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths,
};
