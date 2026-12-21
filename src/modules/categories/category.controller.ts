import type { RequestHandler } from "express";
import mongoose, { Types } from "mongoose";
import { ApiError } from "../../middleware/errors";
import { Product } from "../products/product.model";
import { Catalog, type Category } from "./category.model";
import {
  buildTree,
  readCategories,
  validateCategory,
} from "./category.service";
import {
  validateCategoryId,
  validateCreateCategory,
  validateUpdateCategory,
} from "./category.validation";

async function loadCatalog() {
  return Catalog.findByIdAndUpdate(
    "main",
    { $setOnInsert: { categories: [], __v: 0 } },
    { upsert: true, new: true },
  );
}

type CategoryCatalog = Awaited<ReturnType<typeof loadCatalog>>;

async function saveCatalog(catalog: CategoryCatalog) {
  try {
    await catalog.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) {
      throw new ApiError(
        409,
        "Categories changed concurrently. Retry your edit.",
      );
    }
    throw error;
  }
}

function checkHierarchy(categories: Category[], category: Category) {
  const error = validateCategory(categories, category);
  if (error) {
    throw new ApiError(409, error);
  }
}

export const createCategory: RequestHandler = async (req, res) => {
  const { name, parentId = null } = validateCreateCategory(req.body);
  const catalog = await loadCatalog();
  const category = { id: new Types.ObjectId().toHexString(), name, parentId };
  checkHierarchy(catalog.categories, category);
  catalog.categories.push(category);
  await saveCatalog(catalog);
  res.status(201).json({ category });
};

export const updateCategory: RequestHandler = async (req, res) => {
  const id = validateCategoryId(req.params.id);
  const catalog = await loadCatalog();
  const category = catalog.categories.find((item) => item.id === id);
  if (!category) {
    throw new ApiError(404, "Category not found");
  }
  const changes = validateUpdateCategory(req.body);
  category.set(changes);
  checkHierarchy(catalog.categories, category);
  await saveCatalog(catalog);
  res.json({ category });
};

export const deleteCategory: RequestHandler = async (req, res) => {
  const id = validateCategoryId(req.params.id);
  const catalog = await loadCatalog();
  const index = catalog.categories.findIndex((category) => category.id === id);
  if (index === -1) {
    throw new ApiError(404, "Category not found");
  }
  if (catalog.categories.some((category) => category.parentId === id)) {
    throw new ApiError(409, "Move or delete child categories first");
  }
  if (await Product.exists({ categoryId: id, deleted: false })) {
    throw new ApiError(409, "Move or delete products first");
  }
  catalog.categories.splice(index, 1);
  await saveCatalog(catalog);
  res.sendStatus(204);
};

export const getCategoryTree: RequestHandler = async (_req, res) => {
  res.json({ categories: buildTree(await readCategories()) });
};

export const listCategories: RequestHandler = async (_req, res) => {
  res.json({ categories: await readCategories() });
};
