import { validateRequest } from "@/middleware/validation";
import * as rules from "@/modules/categories/category.validation";
import { Router } from "express";
import { authorize } from "@/modules/auth/middlewares/auth.middleware";
import * as categoryController from "@/modules/categories/category.controller";

export function categoryRoutes(secret: string): Router {
  const router = Router();

  /**
   * @openapi
   * /categories/tree:
   *   get:
   *     operationId: getCategoryTree
   *     tags:
   *       - categories
   *     summary: Get the full hierarchy
   *     description: "Access: Public"
   *     security: []
   *     responses:
   *       "200":
   *         description: Get the full hierarchy
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/CategoryTree"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get("/tree", categoryController.getCategoryTree);

  /**
   * @openapi
   * /categories:
   *   get:
   *     operationId: listCategories
   *     tags:
   *       - categories
   *     summary: List categories
   *     description: "Access: Public"
   *     security: []
   *     responses:
   *       "200":
   *         description: List categories
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Categories"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get("/", categoryController.listCategories);
  router.use(authorize(secret, "admin"));

  /**
   * @openapi
   * /categories:
   *   post:
   *     operationId: createCategory
   *     tags:
   *       - categories
   *     summary: Create a category
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/CreateCategory"
   *           example:
   *             name: Electronics
   *             parentId: null
   *     responses:
   *       "201":
   *         description: Create a category
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/CategoryResult"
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
    validateRequest((req) => rules.validateCreateCategory(req.body)),
    categoryController.createCategory,
  );

  /**
   * @openapi
   * /categories/{id}:
   *   patch:
   *     operationId: updateCategory
   *     tags:
   *       - categories
   *     summary: Rename or reparent a category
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
   *             $ref: "#/components/schemas/UpdateCategory"
   *           example:
   *             name: Mobile phones
   *     responses:
   *       "200":
   *         description: Rename or reparent a category
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/CategoryResult"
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
      id: rules.validateCategoryId(req.params.id),
      changes: rules.validateUpdateCategory(req.body),
    })),
    categoryController.updateCategory,
  );

  /**
   * @openapi
   * /categories/{id}:
   *   delete:
   *     operationId: deleteCategory
   *     tags:
   *       - categories
   *     summary: Remove an empty category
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
   *         description: Remove an empty category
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
  router.delete(
    "/:id",
    validateRequest((req) => rules.validateCategoryId(req.params.id)),
    categoryController.deleteCategory,
  );

  return router;
}
