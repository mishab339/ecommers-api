import { getLogger } from '@/config/logger';
import mongoose from 'mongoose';
import { Product } from '@/modules/products/product.model';
import { ApiError } from '@/middleware/errors';
import { Category } from '@/modules/categories/category.model';

interface TreeNode extends Category {
  children: TreeNode[];
}

export async function readCategories(): Promise<Category[]> {
  const categories = await Category.find().select('name parentId').lean();
  return categories.map(({ _id, name, parentId }) => ({ id: _id, name, parentId: parentId ?? null }));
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

interface CategoryInput { name: string; parentId?: string | null }

async function parentPath(parentId: string | null, session: mongoose.ClientSession, movingId?: string) {
  if (parentId === null) {
    return [];
  }
  // Lock the destination so a concurrent move or deletion forces a transaction retry.
  const parent = await Category.findByIdAndUpdate(parentId, { $inc: { __v: 1 } }, { session });
  if (!parent) {
    throw new ApiError(409, 'Parent category not found');
  }
  if (movingId && (parentId === movingId || parent.ancestors.includes(movingId))) {
    throw new ApiError(409, 'Circular category relationship');
  }
  return [...parent.ancestors, parentId];
}

export async function createCategory({ name, parentId = null }: CategoryInput) {
  const category = await mongoose.connection.transaction(async session => {
    const ancestors = await parentPath(parentId, session);
    const created = await new Category({ name, parentId, ancestors }).save({ session });
    return { id: created._id, name, parentId };
  });
  getLogger().info({ event: 'category.created', categoryId: category.id }, 'Category created');
  return category;
}

export async function updateCategory(id: string, changes: Partial<CategoryInput>) {
  const category = await mongoose.connection.transaction(async session => {
    const current = await Category.findById(id).session(session);
    if (!current) {
      throw new ApiError(404, 'Category not found');
    }
    if (changes.parentId !== undefined && changes.parentId !== current.parentId) {
      const ancestors = await parentPath(changes.parentId, session, id);
      const oldDepth = current.ancestors.length;
      // Keep the moved node and all IDs below it, replacing only the old prefix.
      await Category.updateMany({ ancestors: id }, [{
        $set: {
          ancestors: {
            $concatArrays: [ancestors, { $slice: ['$ancestors', oldDepth, { $size: '$ancestors' }] }],
          },
        },
      }], { session });
      current.ancestors = ancestors;
      current.parentId = changes.parentId;
    }
    current.name = changes.name ?? current.name;
    await current.save({ session });
    return { id, name: current.name, parentId: current.parentId };
  });
  getLogger().info({ event: 'category.updated', categoryId: id }, 'Category updated');
  return category;
}

export async function deleteCategory(id: string) {
  await mongoose.connection.transaction(async session => {
    const removed = await Category.findByIdAndDelete(id, { session });
    if (!removed) {
      throw new ApiError(404, 'Category not found');
    }
    if (await Category.exists({ parentId: id }).session(session)) {
      throw new ApiError(409, 'Move or delete child categories first');
    }
    if (await Product.exists({ categoryId: id, deleted: false }).session(session)) {
      throw new ApiError(409, 'Move or delete products first');
    }
  });
  getLogger().info({ event: 'category.deleted', categoryId: id }, 'Category deleted');
}

export async function getCategoryTree() {
  return buildTree(await readCategories());
}

export async function migrateLegacyCatalog() {
  const catalogs = mongoose.connection.collection<{ _id: string; categories: Category[]; migratedAt?: Date }>('catalogs');
  const pending = { _id: 'main', migratedAt: { $exists: false } };
  if (!await catalogs.findOne(pending, { projection: { _id: 1 } })) {
    return;
  }

  await mongoose.connection.transaction(async session => {
    const catalog = await catalogs.findOneAndUpdate(pending, { $set: { migratedAt: new Date() } }, { session });
    if (!catalog) {
      return;
    }
    const records = catalog.categories;
    const byId = new Map(records.map(record => [record.id, record]));
    const documents = records.map(record => {
      const error = validateCategory(records, record);
      if (error) {
        throw new Error('Invalid legacy category: ' + error);
      }
      const ancestors: string[] = [];
      let parentId = record.parentId;
      while (parentId !== null) {
        ancestors.push(parentId);
        parentId = byId.get(parentId)!.parentId;
      }
      return { _id: record.id, name: record.name, parentId: record.parentId, ancestors: ancestors.reverse() };
    });
    await Category.insertMany(documents, { session });
  });
}
