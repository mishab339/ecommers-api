import { Catalog, type Category } from './category.model';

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
