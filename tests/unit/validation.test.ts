import { validateRegistration } from '../../src/modules/auth/auth.validation';
import { validateUpdateCategory } from '../../src/modules/categories/category.validation';
import { validateCreateOrder, validateOrderStatus } from '../../src/modules/orders/order.validation';
import { validateCreateProduct, validateProductQuery, validateUpdateProduct } from '../../src/modules/products/product.validation';
import { validateUserQuery, validateUserStatus } from '../../src/modules/users/user.validation';

const id = '64a123456789abcdef123456';

it('normalizes registration and rejects role injection', () => {
  const input = { name: ' Maya ', email: ' Maya@Example.com ', password: 'example-only' };
  expect(validateRegistration(input)).toEqual({ ...input, name: 'Maya', email: 'maya@example.com' });
  expect(() => validateRegistration({ ...input, role: 'admin' })).toThrow('Invalid registration');
});

it('accepts boolean account status only with a valid user ID', () => {
  expect(() => validateUserStatus('invalid', { isActive: true })).toThrow();
  expect(() => validateUserStatus(id, { isActive: 'false' })).toThrow();
  expect(validateUserStatus(id, { isActive: false }).body.isActive).toBe(false);
});

it('shares pagination defaults and enforces limits', () => {
  expect(validateUserQuery({})).toEqual({ page: 1, limit: 20 });
  expect(validateProductQuery({ page: '2' }).page).toBe(2);
  expect(() => validateUserQuery({ limit: 101 })).toThrow();
  expect(() => validateProductQuery({ minPrice: '20', maxPrice: '10' })).toThrow();
});

it('allows moving a category to the root and rejects empty updates', () => {
  expect(validateUpdateCategory({ parentId: null })).toEqual({ parentId: null });
  expect(() => validateUpdateCategory({})).toThrow();
  expect(() => validateUpdateProduct({})).toThrow();
});

it('normalizes product codes and rejects fractional stock and sub-cent prices', () => {
  const product = { name: 'Cable', sku: ' usb-a ', price: 3, stock: 8, categoryId: id };
  expect(validateCreateProduct(product).sku).toBe('USB-A');
  expect(() => validateUpdateProduct({ stock: 1.5 })).toThrow();
  expect(() => validateUpdateProduct({ price: 1.234 })).toThrow();
});

it('rejects duplicate IDs regardless of case and unsupported order statuses', () => {
  const items = [id, id.toUpperCase()].map(productId => ({ productId, quantity: 1 }));
  expect(() => validateCreateOrder({ items })).toThrow();
  expect(() => validateOrderStatus(id, { status: 'Unknown' })).toThrow();
});
