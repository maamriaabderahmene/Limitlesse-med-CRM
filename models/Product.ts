import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IVariationOption {
  value: string;
  sku: string;
  price: number;
  stock: number;
  barcode: string;
  image: string;
}

export interface IVariationGroup {
  name: string;
  options: IVariationOption[];
}

export interface IProductDocument extends Document {
  productId: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  images: string[];
  isActive: boolean;
  variationGroups: IVariationGroup[];
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId;
}

const VariationOptionSchema = new Schema<IVariationOption>({
  value: { type: String, required: true },
  sku: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  barcode: { type: String, default: '' },
  image: { type: String, default: '' },
});

const VariationGroupSchema = new Schema<IVariationGroup>({
  name: { type: String, required: true },
  options: { type: [VariationOptionSchema], default: [] },
});

const ProductSchema = new Schema<IProductDocument>(
  {
    productId: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 200 },
    description: { type: String, default: '' },
    category: { type: String, required: true, index: true },
    brand: { type: String, default: '' },
    images: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    variationGroups: { type: [VariationGroupSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ProductSchema.index({ name: 'text', category: 'text' });
ProductSchema.index({ category: 1, isActive: 1 });
ProductSchema.index({ createdBy: 1 });

const Product: Model<IProductDocument> =
  mongoose.models.Product || mongoose.model<IProductDocument>('Product', ProductSchema);

export default Product;
