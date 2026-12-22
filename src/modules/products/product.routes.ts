import { validateRequest } from "@/middleware/validation";
import * as rules from "@/modules/products/product.validation";
import { Router } from "express";
import { authorize } from "@/modules/auth/middlewares/auth.middleware";
import * as productController from "@/modules/products/product.controller";

export function productRoutes(secret: string): Router {
  const router = Router();

  /**
   * @openapi
   * /products:
   *   get:
   *     operationId: listProducts
   *     tags:
   *       - products
   *     summary: Search active products
   *     description: "Access: Public"
   *     security: []
   *     parameters:
   *       - $ref: "#/components/parameters/page"
   *       - $ref: "#/components/parameters/limit"
   *       - $ref: "#/components/parameters/search"
   *       - $ref: "#/components/parameters/categoryId"
   *       - $ref: "#/components/parameters/minPrice"
   *       - $ref: "#/components/parameters/maxPrice"
   *       - $ref: "#/components/parameters/sort"
   *     responses:
   *       "200":
   *         description: Search active products
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Products"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get(
    "/",
    validateRequest((req) => rules.validateProductQuery(req.query)),
    productController.listProducts(false),
  );

  /**
   * @openapi
   * /products/admin:
   *   get:
   *     operationId: listAdminProducts
   *     tags:
   *       - products
   *     summary: Include inactive products
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - $ref: "#/components/parameters/page"
   *       - $ref: "#/components/parameters/limit"
   *       - $ref: "#/components/parameters/search"
   *       - $ref: "#/components/parameters/categoryId"
   *       - $ref: "#/components/parameters/minPrice"
   *       - $ref: "#/components/parameters/maxPrice"
   *       - $ref: "#/components/parameters/sort"
   *     responses:
   *       "200":
   *         description: Include inactive products
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Products"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get(
    "/admin",
    authorize(secret, "admin"),
    validateRequest((req) => rules.validateProductQuery(req.query)),
    productController.listProducts(true),
  );

  /**
   * @openapi
   * /products/{id}:
   *   get:
   *     operationId: getProduct
   *     tags:
   *       - products
   *     summary: Read an active product
   *     description: "Access: Public"
   *     security: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     responses:
   *       "200":
   *         description: Read an active product
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/ProductResult"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get(
    "/:id",
    validateRequest((req) => rules.validateProductLookup(req.params.id)),
    productController.getProduct,
  );
  router.use(authorize(secret, "admin"));

  /**
   * @openapi
   * /products:
   *   post:
   *     operationId: createProduct
   *     tags:
   *       - products
   *     summary: Create a product
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/CreateProduct"
   *           example:
   *             name: Travel charger
   *             sku: CHG-01
   *             stock: 5
   *             price: 25
   *             salePrice: 19.95
   *             categoryId: 64a123456789abcdef123456
   *     responses:
   *       "201":
   *         description: Create a product
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/ProductResult"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post(
    "/",
    validateRequest((req) => rules.validateCreateProduct(req.body)),
    productController.createProduct,
  );

  /**
   * @openapi
   * /products/{id}:
   *   patch:
   *     operationId: updateProduct
   *     tags:
   *       - products
   *     summary: Update a product
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/UpdateProduct"
   *           example:
   *             stock: 10
   *     responses:
   *       "200":
   *         description: Update a product
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/ProductResult"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.patch(
    "/:id",
    validateRequest((req) => ({
      id: rules.validateProductId(req.params.id),
      changes: rules.validateUpdateProduct(req.body),
    })),
    productController.updateProduct,
  );

  /**
   * @openapi
   * /products/{id}:
   *   delete:
   *     operationId: deleteProduct
   *     tags:
   *       - products
   *     summary: Soft-delete a product
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     responses:
   *       "204":
   *         description: Soft-delete a product
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.delete(
    "/:id",
    validateRequest((req) => rules.validateProductLookup(req.params.id)),
    productController.deleteProduct,
  );

  return router;
}
