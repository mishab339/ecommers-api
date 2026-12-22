
import { buildTree, validateCategory } from '../../src/modules/categories/category.service';

const root = { id: '1', name: 'Electronics', parentId: null };
const phones = { id: '2', name: 'Phones', parentId: '1' };
const android = { id: '3', name: 'Android', parentId: '2' };
const records = [android, phones, root];

it('builds an unordered hierarchy without modifying the source records', () => {
  const tree = buildTree(records);
  expect(tree[0].children[0].children[0]).toEqual({ ...android, children: [] });
  expect(root).not.toHaveProperty('children');
  expect(buildTree([])).toEqual([]);
});

it('allows repeated names in separate branches but rejects case-insensitive siblings', () => {
  const duplicate = { ...phones, id: '4', name: 'PHONES' };
  expect(validateCategory(records, duplicate)).toMatch(/already exists/);
  expect(validateCategory(records, { ...duplicate, parentId: null })).toBeNull();
});

it('detects indirect cycles, missing parents and self references', () => {
  for (const parentId of ['1', '3']) {
    expect(validateCategory(records, { ...root, parentId })).toMatch(/Circular/);
  }
  expect(validateCategory(records, { ...phones, parentId: 'missing' })).toMatch(/not found/);
});
