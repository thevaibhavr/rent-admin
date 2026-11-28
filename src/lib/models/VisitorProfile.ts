import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IVisitorProfile extends Document {
  visitorId: string;
  name: string;
  mobile: string;
  city: string;
  interestOverride?: string;
  interestHistory: Array<{ interest: string; createdAt: Date }>;
  whatsappMessageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const visitorProfileSchema = new Schema<IVisitorProfile>({
  visitorId: { type: String, required: true, unique: true, maxlength: 100 },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  mobile: { type: String, required: true, trim: true, maxlength: 16 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  interestOverride: { type: String, trim: true, maxlength: 100, default: '' },
  interestHistory: {
    type: [{ interest: { type: String, required: true, maxlength: 100 }, createdAt: { type: Date, required: true } }],
    default: [],
  },
  whatsappMessageCount: { type: Number, min: 0, default: 0 },
}, {
  timestamps: true,
  collection: 'visitor_profiles',
});

const VisitorProfile: Model<IVisitorProfile> =
  mongoose.models.VisitorProfile || mongoose.model<IVisitorProfile>('VisitorProfile', visitorProfileSchema);

export default VisitorProfile;
