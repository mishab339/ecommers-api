import { getLogger } from '@/config/logger';
import mongoose, { Types } from 'mongoose';
import { Product } from '@/modules/products/product.model';
import { ApiError } from '@/middleware/errors';
import { Catalog, type Category } from '@/modules/categories/category.model';

interface TreeNode extends Category {
  children: TreeNode[];
}

export async function readCategories(): Promise<Category[]> {
  const catalog = await Catalog.findById('main').lean();
  return catalog?.categories ?? [];
}

export function buildTree(categories: Category[]): TreeNode[] {
  const nodes = new Map<string, TreeNode>();
  const roots: TreeNode[] = [];
  for (const category of categories) {
    nodes.set(category.id, { ...category, children: [] });
  }
  for (const node of nodes.values()) {
    if (node.parentId === null) {
      roots.push(node);
    } else {
      nodes.get(node.parentId)!.children.push(node);
    }
  }
  return roots;
}

export function validateCategory(categories: Category[], candidate: Category): string | null {
  const byId = new Map(categories.map(category => [category.id, category]));
  let parentId = candidate.parentId;
  const visited = new Set([candidate.id]);
  while (parentId !== null) {
    if (visited.has(parentId)) {
      return 'Circular category relationship';
    }
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) {
      return 'Parent category not found';
    }
    parentId = parent.parentId;
  }
  const duplicate = categories.some(category =>
    category.id !== candidate.id && category.parentId === candidate.parentId &&
    category.name.toLowerCase() === candidate.name.toLowerCase());
  return duplicate ? 'Category already exists under this parent' : null;
}

async function loadCatalog() {
  return Catalog.findByIdAndUpdate(
    'main',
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
        'Categories changed concurrently. Retry your edit.',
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

interface CategoryInput { name: string; parentId?: string | null }

export async function createCategory({ name, parentId = null }: CategoryInput) {
  const catalog = await loadCatalog();
  const category = { id: new Types.ObjectId().toHexString(), name, parentId };
  checkHierarchy(catalog.categories, category);
  catalog.categories.push(category);
  await saveCatalog(catalog);
  getLogger().info({ event: 'category.created', categoryId: category.id }, 'Category created');
  return category;
}

export async function updateCategory(id: string, changes: Partial<CategoryInput>) {
  const catalog = await loadCatalog();
  const category = catalog.categories.find((item) => item.id === id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }
  category.set(changes);
  checkHierarchy(catalog.categories, category);
  await saveCatalog(catalog);
  getLogger().info({ event: 'category.updated', categoryId: id }, 'Category updated');
  return category;
}

export async function deleteCategory(id: string) {
  const catalog = await loadCatalog();
  const index = catalog.categories.findIndex((category) => category.id === id);
  if (index === -1) {
    throw new ApiError(404, 'Category not found');
  }
  if (catalog.categories.some((category) => category.parentId === id)) {
    throw new ApiError(409, 'Move or delete child categories first');
  }
  if (await Product.exists({ categoryId: id, deleted: false })) {
    throw new ApiError(409, 'Move or delete products first');
  }
  catalog.categories.splice(index, 1);
  await saveCatalog(catalog);
  getLogger().info({ event: 'category.deleted', categoryId: id }, 'Category deleted');
}

export async function getCategoryTree() {
  return buildTree(await readCategories());
}
