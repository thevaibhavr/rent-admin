import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IBusTiming extends Document {
  busName: string;
  dalodaTime: string;
  destinationTime: string;
  fromLocation: string;
  toLocation: string;
  route: string;
  contactNumber: string;
  image: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const busTimingSchema = new Schema<IBusTiming>(
  {
    busName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Bus name cannot be more than 100 characters'],
    },
    dalodaTime: {
      type: String,
      default: '',
      trim: true,
      validate: {
        validator: (value: string) =>
          value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
        message: 'Daloda time must use HH:mm format',
      },
    },
    destinationTime: {
      type: String,
      default: '',
      trim: true,
      validate: {
        validator: (value: string) =>
          value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
        message: 'Destination time must use HH:mm format',
      },
    },
    fromLocation: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Starting location cannot be more than 100 characters'],
    },
    toLocation: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Destination location cannot be more than 100 characters'],
    },
    route: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Route cannot be more than 300 characters'],
    },
    contactNumber: {
      type: String,
      default: '',
      trim: true,
      maxlength: [20, 'Contact number cannot be more than 20 characters'],
    },
    image: {
      type: String,
      default: '',
      maxlength: [1000, 'Image URL cannot be more than 1000 characters'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [1000, 'Note cannot be more than 1000 characters'],
    },
  },
  { timestamps: true },
);

busTimingSchema.index({ busName: 1, fromLocation: 1, toLocation: 1 });

const BusTiming: Model<IBusTiming> =
  mongoose.models.BusTiming || mongoose.model<IBusTiming>('BusTiming', busTimingSchema);

export default BusTiming;
