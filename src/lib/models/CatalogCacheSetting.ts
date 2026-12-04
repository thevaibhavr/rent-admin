import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ICatalogCacheSetting extends Document {
  key: string;
  durationMinutes: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

const catalogCacheSettingSchema = new Schema<ICatalogCacheSetting>({
  key: {
    type: String,
    required: true,
    unique: true,
    default: 'storefront',
  },
  durationMinutes: {
    type: Number,
    required: true,
    default: 360,
    min: 1,
    max: 10080,
  },
  revision: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
  },
}, {
  timestamps: true,
});

const CatalogCacheSetting: Model<ICatalogCacheSetting> =
  mongoose.models.CatalogCacheSetting ||
  mongoose.model<ICatalogCacheSetting>('CatalogCacheSetting', catalogCacheSettingSchema);

export default CatalogCacheSetting;
