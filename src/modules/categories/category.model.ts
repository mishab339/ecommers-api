import { model, Schema } from 'mongoose';

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
}

const categorySchema = new Schema<Category>({
  id: { type: String, required: true },
  name: { type: String, required: true },
  parentId: { type: String, default: null },
}, { _id: false, id: false });

// A flat, versioned catalog keeps hierarchy edits atomic on standalone MongoDB.
const catalogSchema = new Schema({
  _id: { type: String, required: true },
  categories: { type: [categorySchema], default: [] },
}, { optimisticConcurrency: true });

export const Catalog = model('Catalog', catalogSchema);
