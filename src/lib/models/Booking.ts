import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { randomUUID } from 'crypto';

export interface IBookingCustomer {
  name: string;
  image?: string;
  location?: string;
  mobile?: string;
  email?: string;
  emergencyContact?: {
    name?: string;
    phone?: string;
  };
  measurements?: {
    bust?: number;
    waist?: number;
    hips?: number;
    shoulder?: number;
    length?: number;
    size?: string;
  };
}

export interface IBookingAdditionalCost {
  reason?: string;
  amount: number;
}

export interface IBookingItem {
  dressId: Types.ObjectId;
  originalPrice?: number; // listed price of the dress when booked
  priceAfterBargain: number; // final price after discount
  discount?: number;
  bookingDate?: Date;

  // Payment tracking
  bookingAmount: number;
  advance: number;
  pending: number;
  finalPayment: number;
  totalPaid: number;

  securityAmount: number;

  // Additional costs
  additionalCosts?: IBookingAdditionalCost[];

  // Transport & Delivery
  sendDate?: Date;
  deliveryMethod?: 'parcel' | 'bus' | 'courier' | 'hand_delivery' | 'other';
  transportCost: number;
  transportPaidBy: 'business' | 'customer';

  // Usage & Return
  receiveDate?: Date;
  dressImage?: string;
  useDress?: string;
  useDressDate?: Date;
  useDressTime?: 'morning' | 'day' | 'evening';

  // Processing & Quality Check
  dryCleaningCost: number;
  conditionOnReturn: 'excellent' | 'very_good' | 'good' | 'fair' | 'damaged' | 'lost';
  damageDescription?: string;
  repairCost: number;
  isRepairable: boolean;

  // Financial calculations
  totalCost: number;
  profit: number;
  status: 'booked' | 'paid' | 'sent' | 'delivered' | 'in_use' | 'returned' | 'processing' | 'completed' | 'damaged' | 'lost';
}

export interface IBooking extends Document {
  bookingId: string;
  items: IBookingItem[];

  // Legacy fields for backward compatibility
  dressId?: Types.ObjectId;
  priceAfterBargain?: number;
  advance: number;
  pending: number;
  securityAmount: number;
  sendDate?: Date;
  receiveDate?: Date;
  dressImage?: string;

  // Common fields
  customer: IBookingCustomer;
  referenceCustomer?: string;

  // Workflow status
  status: 'active' | 'completed' | 'canceled';
  canceledAt?: Date;
  cancelReason?: string;

  // Financial summaries (auto-calculated)
  totalPrice: number;
  totalBookingAmount: number;
  totalAdvance: number;
  totalFinalPayment: number;
  totalPaid: number;
  totalPending: number;
  totalSecurity: number;

  // Cost tracking
  totalTransportCost: number;
  totalDryCleaningCost: number;
  totalRepairCost: number;
  totalOperationalCost: number;

  // Profit/Loss calculation
  grossProfit: number;
  netProfit: number;

  // Workflow milestones
  workflowStage: 'booking' | 'payment' | 'delivery' | 'usage' | 'return' | 'processing' | 'completed';

  // Additional booking details
  deliveryAddress?: string;
  rentalDuration: number;
  returnDeadline?: Date;
  paymentMethod: 'cash' | 'online' | 'card' | 'bank_transfer' | 'upi';
  specialInstructions?: string;

  // Notes and comments
  adminNotes?: string;
  customerNotes?: string;

  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema({
  name: { type: String, required: true },
  image: { type: String },
  location: { type: String },
  mobile: { type: String },
  email: { type: String },
  emergencyContact: {
    name: { type: String },
    phone: { type: String }
  },
  measurements: {
    bust: { type: Number },
    waist: { type: Number },
    hips: { type: Number },
    shoulder: { type: Number },
    length: { type: Number },
    size: { type: String }
  }
}, { _id: false });

const bookingItemSchema = new Schema({
  dressId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  originalPrice: { type: Number }, // listed price of the dress when booked (informational)
  priceAfterBargain: { type: Number, required: true },
  discount: { type: Number, default: 0 }, // originalPrice - priceAfterBargain (informational)
  bookingDate: { type: Date },

  // Payment tracking
  bookingAmount: { type: Number, default: 0 }, // Initial booking payment
  advance: { type: Number, default: 0 }, // Additional advance payments
  pending: { type: Number, default: 0 }, // Remaining amount to be paid
  finalPayment: { type: Number, default: 0 }, // Full payment made before delivery
  totalPaid: { type: Number, default: 0 }, // Total amount received

  securityAmount: { type: Number, default: 0 },

  // Additional costs
  additionalCosts: [{
    reason: { type: String },
    amount: { type: Number, default: 0 }
  }],

  // Transport & Delivery
  sendDate: { type: Date },
  deliveryMethod: { type: String, enum: ['parcel', 'bus', 'courier', 'hand_delivery', 'other'] },
  transportCost: { type: Number, default: 0 }, // Cost of transportation
  transportPaidBy: { type: String, enum: ['business', 'customer'], default: 'business' },

  // Usage & Return
  receiveDate: { type: Date },
  dressImage: { type: String },
  useDress: { type: String },
  useDressDate: { type: Date },
  useDressTime: { type: String, enum: ['morning', 'day', 'evening'] },

  // Processing & Quality Check
  dryCleaningCost: { type: Number, default: 0 },
  conditionOnReturn: {
    type: String,
    enum: ['excellent', 'very_good', 'good', 'fair', 'damaged', 'lost'],
    default: 'good'
  },
  damageDescription: { type: String },
  repairCost: { type: Number, default: 0 },
  isRepairable: { type: Boolean, default: true },

  // Financial calculations
  totalCost: { type: Number, default: 0 }, // transportCost + dryCleaningCost + repairCost
  profit: { type: Number, default: 0 }, // totalPaid - totalCost
  status: {
    type: String,
    enum: ['booked', 'paid', 'sent', 'delivered', 'in_use', 'returned', 'processing', 'completed', 'damaged', 'lost'],
    default: 'booked'
  },
}, { _id: false });

const bookingSchema = new Schema<IBooking>({
  bookingId: { type: String, default: () => `BKG-${randomUUID()}`, unique: true },
  items: { type: [bookingItemSchema], required: true, default: [] },

  // Legacy fields for backward compatibility
  dressId: { type: Schema.Types.ObjectId, ref: 'Product' },
  priceAfterBargain: { type: Number },
  advance: { type: Number, default: 0 },
  pending: { type: Number, default: 0 },
  securityAmount: { type: Number, default: 0 },
  sendDate: { type: Date },
  receiveDate: { type: Date },
  dressImage: { type: String },

  // Common fields
  customer: { type: customerSchema, required: true },
  referenceCustomer: { type: String },

  // Workflow status
  status: {
    type: String,
    enum: ['active', 'completed', 'canceled'],
    default: 'active'
  },
  canceledAt: { type: Date },
  cancelReason: { type: String },

  // Financial summaries (auto-calculated)
  totalPrice: { type: Number, default: 0 }, // Sum of all item priceAfterBargain
  totalBookingAmount: { type: Number, default: 0 }, // Sum of all bookingAmount
  totalAdvance: { type: Number, default: 0 }, // Sum of all advance payments
  totalFinalPayment: { type: Number, default: 0 }, // Sum of all finalPayment
  totalPaid: { type: Number, default: 0 }, // Sum of all totalPaid
  totalPending: { type: Number, default: 0 }, // Sum of all pending amounts
  totalSecurity: { type: Number, default: 0 }, // Sum of all securityAmount

  // Cost tracking
  totalTransportCost: { type: Number, default: 0 }, // Sum of all transportCost
  totalDryCleaningCost: { type: Number, default: 0 }, // Sum of all dryCleaningCost
  totalRepairCost: { type: Number, default: 0 }, // Sum of all repairCost
  totalOperationalCost: { type: Number, default: 0 }, // transportCost + dryCleaningCost + repairCost

  // Profit/Loss calculation
  grossProfit: { type: Number, default: 0 }, // totalPaid - totalPrice
  netProfit: { type: Number, default: 0 }, // grossProfit - totalOperationalCost

  // Workflow milestones
  workflowStage: {
    type: String,
    enum: ['booking', 'payment', 'delivery', 'usage', 'return', 'processing', 'completed'],
    default: 'booking'
  },

  // Additional booking details
  deliveryAddress: { type: String },
  rentalDuration: { type: Number, default: 1 },
  returnDeadline: { type: Date },
  paymentMethod: {
    type: String,
    enum: ['cash', 'online', 'card', 'bank_transfer', 'upi'],
    default: 'cash'
  },
  specialInstructions: { type: String },

  // Notes and comments
  adminNotes: { type: String },
  customerNotes: { type: String },
}, {
  timestamps: true
});

/**
 * Recomputes every derived number on a booking. Used by the pre-save hook and by the
 * update route (findByIdAndUpdate skips hooks), so both always agree.
 *
 * Money rules (unchanged for existing bookings):
 *   totalPaid = bookingAmount + advance + finalPayment
 *   pending   = max(0, priceAfterBargain - totalPaid)
 * Security deposit is refundable and is never part of totalPaid or pending.
 */
export function recalculateBooking(booking: IBooking) {
  if (booking.items && booking.items.length > 0) {
    // Calculate item-level totals
    booking.items.forEach(item => {
      item.totalPaid = (item.bookingAmount || 0) + (item.advance || 0) + (item.finalPayment || 0);
      item.pending = Math.max(0, (item.priceAfterBargain || 0) - item.totalPaid);

      const itemAdditionalCosts = item.additionalCosts?.reduce((sum, cost) => sum + (cost.amount || 0), 0) || 0;
      item.totalCost = (item.transportCost || 0) + (item.dryCleaningCost || 0) + (item.repairCost || 0) + itemAdditionalCosts;

      item.profit = item.totalPaid - item.totalCost;
    });

    // Calculate booking-level financial summaries
    booking.totalPrice = booking.items.reduce((sum, item) => sum + (item.priceAfterBargain || 0), 0);
    booking.totalBookingAmount = booking.items.reduce((sum, item) => sum + (item.bookingAmount || 0), 0);
    booking.totalAdvance = booking.items.reduce((sum, item) => sum + (item.advance || 0), 0);
    booking.totalFinalPayment = booking.items.reduce((sum, item) => sum + (item.finalPayment || 0), 0);
    booking.totalPaid = booking.items.reduce((sum, item) => sum + (item.totalPaid || 0), 0);
    booking.totalPending = booking.items.reduce((sum, item) => sum + (item.pending || 0), 0);
    booking.totalSecurity = booking.items.reduce((sum, item) => sum + (item.securityAmount || 0), 0);

    // Calculate operational costs
    booking.totalTransportCost = booking.items.reduce((sum, item) => sum + (item.transportCost || 0), 0);
    booking.totalDryCleaningCost = booking.items.reduce((sum, item) => sum + (item.dryCleaningCost || 0), 0);
    booking.totalRepairCost = booking.items.reduce((sum, item) => sum + (item.repairCost || 0), 0);
    const totalAdditionalCosts = booking.items.reduce((sum, item) => {
      return sum + (item.additionalCosts?.reduce((costSum, cost) => costSum + (cost.amount || 0), 0) || 0);
    }, 0);
    booking.totalOperationalCost = booking.totalTransportCost + booking.totalDryCleaningCost + booking.totalRepairCost + totalAdditionalCosts;

    // Calculate profits
    booking.grossProfit = booking.totalPaid - booking.totalPrice;
    booking.netProfit = booking.grossProfit - booking.totalOperationalCost;

    // Determine workflow stage based on item statuses
    const itemStatuses = booking.items.map(item => item.status);
    if (itemStatuses.every(status => status === 'completed')) {
      booking.workflowStage = 'completed';
    } else if (itemStatuses.some(status => status === 'processing')) {
      booking.workflowStage = 'processing';
    } else if (itemStatuses.some(status => status === 'returned')) {
      booking.workflowStage = 'return';
    } else if (itemStatuses.some(status => status === 'in_use')) {
      booking.workflowStage = 'usage';
    } else if (itemStatuses.some(status => status === 'delivered')) {
      booking.workflowStage = 'delivery';
    } else if (itemStatuses.some(status => status === 'sent')) {
      booking.workflowStage = 'delivery';
    } else if (itemStatuses.some(status => status === 'paid')) {
      booking.workflowStage = 'payment';
    } else {
      booking.workflowStage = 'booking';
    }
  } else if (booking.priceAfterBargain) {
    // Legacy single-item support
    booking.totalPrice = booking.priceAfterBargain || 0;
    booking.totalAdvance = booking.advance || 0;
    booking.totalPending = booking.pending || 0;
    booking.totalSecurity = booking.securityAmount || 0;

    // For completed bookings, calculate total paid
    if (booking.status === 'completed') {
      booking.totalPaid = booking.totalAdvance;
      booking.grossProfit = booking.totalPaid - booking.totalPrice;
      booking.netProfit = booking.grossProfit - booking.totalOperationalCost;
    }
  }
}

// Pre-save hook to calculate totals
bookingSchema.pre('save', function() {
  recalculateBooking(this as unknown as IBooking);
});

const Booking: Model<IBooking> = mongoose.models.Booking || mongoose.model<IBooking>('Booking', bookingSchema);

export default Booking;
