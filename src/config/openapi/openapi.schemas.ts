import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
} from "@asteasolutions/zod-to-openapi";
import { z } from "../zod";
import { objectIdSchema, paginationSchema } from "../../middleware/validation";
import {
  loginSchema,
  registrationSchema,
  refreshTokenSchema,
} from "@/modules/auth/auth.validation";
import { userStatusSchema } from "@/modules/users/user.validation";
import {
  createCategorySchema,
  updateCategorySchema,
} from "@/modules/categories/category.validation";
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
} from "@/modules/products/product.validation";
import {
  createOrderSchema,
  orderStatusSchema,
} from "@/modules/orders/order.validation";

const registry = new OpenAPIRegistry();

const id = registry.register(
  "ObjectId",
  objectIdSchema.openapi({ example: "64a123456789abcdef123456" }),
);

registry.register("Login", loginSchema);
registry.register("Registration", registrationSchema);
registry.register("RefreshToken", refreshTokenSchema);
registry.register("UserStatusUpdate", userStatusSchema.shape.body);
registry.register("CreateCategory", createCategorySchema);
registry.register(
  "UpdateCategory",
  updateCategorySchema.openapi({ minProperties: 1 }),
);
registry.register("CreateProduct", createProductSchema);
registry.register(
  "UpdateProduct",
  updateProductSchema.openapi({ minProperties: 1 }),
);
registry.register(
  "CreateOrder",
  createOrderSchema.openapi({
    description: "Each product ID must occur only once.",
  }),
);
registry.register("OrderStatusUpdate", orderStatusSchema.shape.body);

for (const [name, schema] of Object.entries(productQuerySchema.shape)) {
  registry.registerParameter(
    name,
    schema.openapi({
      param: { name, in: "query", required: false },
    }),
  );
}

const user = z.object({
  id,
  name: registrationSchema.shape.name,
  email: loginSchema.shape.email,
  role: z.enum(["admin", "customer"]),
});
const category = registry.register(
  "Category",
  z.object({
    id,
    name: createCategorySchema.shape.name,
    parentId: id.nullable(),
  }),
);
const product = registry.register(
  "Product",
  z.object({
    ...createProductSchema.shape,
    _id: id,
    effectivePrice: z.number(),
  }),
);
const order = registry.register(
  "Order",
  z.object({
    _id: id,
    customerId: id,
    status: orderStatusSchema.shape.body.shape.status,
    total: z.number(),
    createdAt: z.iso.datetime(),
    items: z.array(
      z.object({
        productId: id,
        name: z.string(),
        sku: z.string(),
        quantity: z.int(),
        unitPrice: z.number(),
        subtotal: z.number(),
      }),
    ),
  }),
);

function success(name: string, data: z.ZodType) {
  registry.register(
    name,
    z.object({ success: z.literal(true), message: z.string(), data }),
  );
}

const page = { ...paginationSchema.shape, total: z.int().nonnegative() };
success("Health", z.object({ status: z.literal("ok") }));
success("Profile", z.object({ user }));
success(
  "Tokens",
  z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    tokenType: z.literal("Bearer"),
    expiresIn: z.int(),
    refreshExpiresAt: z.iso.datetime(),
  }),
);
success(
  "Users",
  z.object({ ...page, users: z.array(user.extend({ isActive: z.boolean() })) }),
);
success(
  "UserStatus",
  z.object({ user: z.object({ id, isActive: z.boolean() }) }),
);
success("CategoryResult", z.object({ category }));
success("Categories", z.object({ categories: z.array(category) }));
success("ProductResult", z.object({ product }));
success("Products", z.object({ ...page, products: z.array(product) }));
success("OrderResult", z.object({ order }));
success("Orders", z.object({ ...page, orders: z.array(order) }));

const children = {
  type: "array" as const,
  items: { $ref: "#/components/schemas/TreeNode" },
};
registry.registerComponent("schemas", "TreeNode", {
  allOf: [
    { $ref: "#/components/schemas/Category" },
    { type: "object", required: ["children"], properties: { children } },
  ],
});
registry.registerComponent("schemas", "CategoryTree", {
  type: "object",
  required: ["success", "message", "data"],
  properties: {
    success: { type: "boolean", enum: [true] },
    message: { type: "string" },
    data: {
      type: "object",
      required: ["categories"],
      properties: { categories: children },
    },
  },
});
registry.registerComponent("schemas", "Error", {
  type: "object",
  required: ["success", "message", "data"],
  properties: {
    success: { type: "boolean", enum: [false] },
    message: { type: "string" },
    data: { type: "object", nullable: true, enum: [null] },
    errors: {
      type: "object",
      additionalProperties: { type: "array", items: { type: "string" } },
    },
  },
});

export const components = new OpenApiGeneratorV3(
  registry.definitions,
).generateComponents().components;
