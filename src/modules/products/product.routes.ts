import { validateRequest } from "../../middleware/validation";
import * as rules from "./product.validation";
import { Router } from "express";
import { authorize } from "../auth/middlewares/auth.middleware";
import * as productController from "./product.controller";

export function productRoutes(secret: string): Router {
  const router = Router();

  router.get(
    "/",
    validateRequest((req) => rules.validateProductQuery(req.query)),
    productController.listProducts(false),
  );
  router.get(
    "/admin",
    authorize(secret, "admin"),
    validateRequest((req) => rules.validateProductQuery(req.query)),
    productController.listProducts(true),
  );
  router.get(
    "/:id",
    validateRequest((req) => rules.validateProductLookup(req.params.id)),
    productController.getProduct,
  );
  router.use(authorize(secret, "admin"));
  router.post(
    "/",
    validateRequest((req) => rules.validateCreateProduct(req.body)),
    productController.createProduct,
  );
  router.patch(
    "/:id",
    validateRequest((req) => ({
      id: rules.validateProductId(req.params.id),
      changes: rules.validateUpdateProduct(req.body),
    })),
    productController.updateProduct,
  );
  router.delete(
    "/:id",
    validateRequest((req) => rules.validateProductLookup(req.params.id)),
    productController.deleteProduct,
  );

  return router;
}
