export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;     
    zipCode?: string;
    country?: string;
  };
  avatar?: string;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  _id: string;
  name: string;
  description?: string;
  image: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Occasion {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  slug: string;
  status: 'active' | 'inactive';
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BusTiming {
  _id: string;
  busName: string;
  dalodaTime: string;
  destinationTime: string;
  fromLocation: string;
  toLocation: string;
  route: string;
  contactNumber: string;
  image: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategory =
  | 'market_purchase'
  | 'repair_maintenance'
  | 'transport'
  | 'utilities'
  | 'packaging'
  | 'other'
  | (string & {});

export type ExpensePaymentMethod =
  | 'cash'
  | 'upi'
  | 'bank_transfer'
  | 'card'
  | 'other';

export interface Expense {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  vendor?: string;
  paymentMethod: ExpensePaymentMethod;
  paidBy?: string;
  receiptImage?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpensesResponse {
  success: boolean;
  data: {
    expenses: Expense[];
    totalPages: number;
    currentPage: number;
    total: number;
    totalAmount: number;
    categoryTotals: Array<{ category: ExpenseCategory; amount: number }>;
  };
}

export interface CatalogCacheSettings {
  durationMinutes: number;
  indexingMode: 'random' | 'manual';
  manualProductIds: string[];
}

export interface Merchant {
  _id: string;
  name: string;
  mobilenumber?: number;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSize {
  size: string;
  isAvailable: boolean;
  quantity: number;
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  category: Category;
  categories: Category[];
  occasions?: Occasion[];
  occasion?: Occasion;
  Owner?: Merchant;
  images: string[];
  price?: number;
  merchantPrice?: number;
  originalPrice: number;
  packOf?: number;
  deposit?: number;
  sizes: ProductSize[];
  color?: string;
  brand?: string;
  material?: string;
  condition?: 'Excellent' | 'Very Good' | 'Good' | 'Fair';
  rentalDuration?: number;
  isAvailable: boolean;
  isFeatured: boolean;
  isHighlighted: boolean;
  highlightOrder: number;
  tags: string[];
  specifications?: Record<string, string>;
  careInstructions?: string;
  slug: string;
  views: number;
  rating: number;
  numReviews: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  product: Product;
  quantity: number;
  rentalDuration: number;
  price: number;
  totalPrice: number;
}

export interface ShippingAddress {
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Order {
  _id: string;
  user: User;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  paymentMethod: 'Credit Card' | 'Debit Card' | 'PayPal' | 'Cash on Delivery';
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  orderStatus: 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Returned' | 'Cancelled';
  subtotal: number;
  shippingCost: number;
  tax: number;
  totalAmount: number;
  orderNumber: string;
  rentalStartDate: string;
  rentalEndDate: string;
  notes?: string;
  adminNotes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    [key: string]: T[] | number | { totalPages: number; currentPage: number; total: number };
    totalPages: number;
    currentPage: number;
    total: number;
  };
}

export interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  adminUsers: number;
  regularUsers: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  // Booking statistics
  totalBookings?: number;
  totalCustomers?: number;
  newCustomers?: number;
  repeatCustomers?: number;
  totalVisitors?: number;
  totalAdvance?: number;
  totalPending?: number;
  totalSecurity?: number;
  totalPaid?: number; // Total amount paid for completed bookings
  totalBookingAmount?: number; // Total booking amounts collected
  totalFinalPayment?: number; // Total final payments
  totalTransportCost?: number; // Total transport costs
  totalDryCleaningCost?: number; // Total dry cleaning costs
  totalRepairCost?: number; // Total repair costs
  totalOperationalCost?: number; // Total operational costs
  grossProfit?: number; // Total gross profit
  netProfit?: number; // Total net profit
  activeBookings?: number;
  completedBookings?: number;
  canceledBookings?: number;
  pendingBookings?: number;
  // Customer statistics
  customerTotalCustomers?: number;
  customerActiveCustomers?: number;
  topCustomers?: Customer[]; // Array of top customer objects
  // Trend & recent activity
  monthlyTrend?: MonthlyTrendPoint[];
  recentBookings?: RecentBooking[];
  // Money summary (excludes canceled bookings) and the rows behind every figure
  finance?: DashboardFinance;
  breakdowns?: DashboardBreakdowns;
}

export interface DashboardFinance {
  revenue: number; // sum of final prices
  received: number; // booking + advance + balance payments
  pending: number;
  security: number; // refundable deposits (not part of received)
  expense: number; // operational expense
  bookingAmount: number;
  advance: number;
  balance: number;
  transport: number;
  dryCleaning: number;
  repair: number;
  extra: number;
}

export interface MoneyBreakdownRow {
  _id: string;
  bookingId: string;
  customer: string;
  mobile: string;
  date: string;
  dress: string;
  amount: number;
  detail: string;
  label?: string;
}

export type DashboardBreakdowns = Record<'revenue' | 'received' | 'pending' | 'security' | 'expense', MoneyBreakdownRow[]>;

export interface MonthlyTrendPoint {
  month: string;
  revenue: number;
  received: number;
  expense: number;
  bookings: number;
}

export interface RecentBooking {
  _id: string;
  bookingId: string;
  customerName: string;
  customerMobile: string;
  itemsCount: number;
  totalPrice: number;
  totalPaid: number;
  status: 'active' | 'completed' | 'canceled';
  createdAt: string;
}

export interface AnalyticsViewer {
  visitorId: string;
  name: string;
  mobile: string;
  city: string;
  views: number;
  clicks: number;
  isUnknown: boolean;
}

export interface AnalyticsDashboardData {
  summary: {
    totalProductViews: number;
    totalProductClicks: number;
    uniqueVisitors: number;
    repeatVisitors: number;
    identifiedVisitors: number;
    unknownVisitors: number;
    totalCategoryClicks: number;
    totalSearches: number;
    visitorProfilesCount: number;
    clickThroughRate: number;
    avgViewsPerVisitor: number;
  };
  visitorProfiles: VisitorProfileRecord[];
  products: ProductActivityStat[];
  mostClickedProducts: ProductActivityStat[];
  dailyTrend: Array<{
    date: string;
    views: number;
    clicks: number;
    uniqueVisitors: number;
    newVisitors: number;
    visitors: Array<Pick<VisitorProfileRecord, 'visitorId' | 'name' | 'mobile' | 'city'>>;
  }>;
  hourlyViews: Array<{
    hour: number;
    views: number;
  }>;
  topVisitors: Array<{
    visitorId: string;
    name: string;
    mobile: string;
    city: string;
    isUnknown: boolean;
    views: number;
    uniqueDresses: number;
    lastSeen: string;
  }>;
  categories: Array<{
    categorySlug: string;
    name: string;
    totalClicks: number;
    uniqueVisitors: number;
  }>;
  searchKeywords: Array<{
    keyword: string;
    searches: number;
    uniqueVisitors: number;
    noResultSearches: number;
  }>;
  noResultSearches: Array<{
    keyword: string;
    searches: number;
    uniqueVisitors: number;
    noResultSearches: number;
  }>;
}

export type VisitorActivityFilter =
  | 'all'
  | 'last_7_days'
  | 'today'
  | 'yesterday'
  | 'last_15_days'
  | 'not_visited_30';

export type VisitorTypeFilter = 'all' | 'new' | 'existing';

export interface VisitorProfileRecord {
  visitorId: string;
  name: string;
  mobile: string;
  city: string;
  createdAt: string;
  lastSeen?: string | null;
  visitorType?: Exclude<VisitorTypeFilter, 'all'>;
  interestOverride?: string;
  whatsappMessageCount?: number;
}

export interface VisitorProfilesResponse {
  profiles: VisitorProfileRecord[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export interface VisitorActivityDress {
  productId: string;
  name: string;
  views: number;
  clicks: number;
  lastViewedAt: string | null;
  lastClickedAt: string | null;
  imageUrl: string | null;
  detailUrl: string;
}

export interface VisitorInterestStat {
  name: string;
  views: number;
}

export interface VisitorInterestHistoryEntry {
  interest: string;
  kind: 'category' | 'occasion' | 'manual';
  createdAt: string;
  views?: number;
}

export interface VisitorActivityCategory {
  slug: string;
  name: string;
  clicks: number;
  lastClickedAt: string | null;
}

export interface VisitorActivitySearch {
  keyword: string;
  count: number;
  noResults: number;
  lastSearchedAt: string | null;
}

export type VisitorActivityRange = 'all' | 'today' | 'yesterday' | '7d' | '15d' | '30d' | 'custom';

export interface VisitorActivityTimelineItem {
  type: 'product_view' | 'product_click' | 'category_click' | 'search' | 'session_start';
  label: string;
  detail: string | null;
  productId: string | null;
  detailUrl: string | null;
  createdAt: string;
  sessionId: string | null;
}

export interface VisitorActivitySession {
  sessionId: string;
  openedAt: string;
  activityCount: number;
  activities: VisitorActivityTimelineItem[];
}

export interface VisitorProfileDetail {
  profile: VisitorProfileRecord;
  summary: {
    totalViews: number;
    totalProductClicks: number;
    uniqueDresses: number;
    totalSearches: number;
    totalCategoryClicks: number;
    totalEvents: number;
    activeDays: number;
    totalSessions: number;
    firstSeen: string | null;
    lastSeen: string | null;
  };
  range: VisitorActivityRange;
  dresses: VisitorActivityDress[];
  categories: VisitorActivityCategory[];
  productCategories: VisitorInterestStat[];
  occasions: VisitorInterestStat[];
  interestHistory: VisitorInterestHistoryEntry[];
  searches: VisitorActivitySearch[];
  timeline: VisitorActivityTimelineItem[];
  sessions: VisitorActivitySession[];
}

export interface HighlyInterestedVisitor extends VisitorProfileRecord {
  uniqueDresses: number;
  totalViews: number;
  totalProductClicks: number;
  totalSearches: number;
  sessionCount: number;
  inferredInterest: string;
  topProducts: Array<{ productId: string; name: string; views: number }>;
  categories: VisitorInterestStat[];
  occasions: VisitorInterestStat[];
  searches: Array<{ keyword: string; count: number }>;
}

export type HighlyInterestedPeriod = 'today' | 'yesterday' | 'last_3_days' | 'last_7_days' | 'last_1_month';
export type HighlyInterestedSort = 'recent' | 'oldest' | 'top' | 'message_1' | 'message_2';

export interface HighlyInterestedVisitorsResponse {
  visitors: HighlyInterestedVisitor[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export interface ProductActivityStat {
    productId: string;
    name: string;
    totalViews: number;
    totalClicks: number;
    uniqueVisitors: number;
    repeatVisitors: number;
    uniqueClickVisitors: number;
    imageUrl: string | null;
    detailUrl: string;
    viewers: AnalyticsViewer[];
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface CreateCategoryData {
  name: string;
  description?: string;
  image: string;
  sortOrder?: number;
}

export interface CreateOccasionData {
  name: string;
  description?: string;
  image?: string;
  status?: 'active' | 'inactive';
  displayOrder?: number;
}

export interface CreateBusTimingData {
  busName: string;
  dalodaTime: string;
  destinationTime: string;
  fromLocation: string;
  toLocation: string;
  route: string;
  contactNumber: string;
  image?: string;
  note?: string;
}

export interface CreateExpenseData {
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  vendor?: string;
  paymentMethod: ExpensePaymentMethod;
  paidBy?: string;
  receiptImage?: string;
  note?: string;
}

export interface CreateProductData {
  name: string;
  description: string;
  categories: string[];
  occasions?: string[];
  occasion?: string;
  Owner?: string;
  images: string[];
  price?: number;
  merchantPrice?: number;
  originalPrice: number;
  packOf?: number;
  deposit?: number;
  sizes: ProductSize[];
  color?: string;
  rentalDuration?: number;
  condition?: 'Excellent' | 'Very Good' | 'Good' | 'Fair';
  brand?: string;
  material?: string;
  tags?: string[];
  careInstructions?: string;
  isFeatured?: boolean;
  specifications?: Record<string, string>;
}

export interface CreateMerchantData {
  name: string;
  mobilenumber?: number;
  address?: string;
}

export interface UpdateOrderStatusData {
  orderStatus: Order['orderStatus'];
  paymentStatus?: Order['paymentStatus'];
  adminNotes?: string;
} 

export interface BookingCustomer {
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

export interface BookingItem {
  dressId: string | Product;
  originalPrice?: number;
  priceAfterBargain: number;
  discount?: number;

  // Payment tracking
  bookingAmount?: number; // Initial booking payment
  advance?: number; // Additional advance payments
  pending?: number; // Remaining amount to be paid
  finalPayment?: number; // Full payment made before delivery
  totalPaid?: number; // Total amount received

  securityAmount?: number;

  // Additional costs
  additionalCosts?: Array<{reason: string, amount: number}>;

  // Booking & Timeline
  bookingDate?: string;

  // Transport & Delivery
  sendDate?: string;
  deliveryMethod?: 'parcel' | 'bus' | 'courier' | 'hand_delivery' | 'other';
  transportCost?: number; // Cost of transportation
  transportPaidBy?: 'business' | 'customer';

  // Usage & Return
  receiveDate?: string;
  dressImage?: string;
  useDress?: string;
  useDressDate?: string;
  useDressTime?: 'morning' | 'day' | 'evening';

  // Processing & Quality Check
  dryCleaningCost?: number;
  conditionOnReturn?: 'excellent' | 'very_good' | 'good' | 'fair' | 'damaged' | 'lost';
  damageDescription?: string;
  repairCost?: number;
  isRepairable?: boolean;

  // Financial calculations
  totalCost?: number; // transportCost + dryCleaningCost + repairCost
  profit?: number; // totalPaid - totalCost
  status?: 'booked' | 'paid' | 'sent' | 'delivered' | 'in_use' | 'returned' | 'processing' | 'completed' | 'damaged' | 'lost';
}

export interface Customer {
  _id: string;
  name: string;
  mobile: string;
  email?: string;
  location?: string;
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
  avatar?: string;
  notes?: string;
  totalBookings?: number;
  totalSpent?: number;
  lastBookingDate?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomersResponse {
  success: boolean;
  data: {
    customers: Customer[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export interface Booking {
  _id: string;
  bookingId: string;
  items?: BookingItem[];

  // Legacy fields for backward compatibility
  dressId?: string | Product;
  priceAfterBargain?: number;
  advance?: number;
  pending?: number;
  securityAmount?: number;
  sendDate?: string;
  receiveDate?: string;
  dressImage?: string;

  // Common fields
  customer: BookingCustomer;
  deliveryAddress?: string;
  rentalDuration?: number;
  returnDeadline?: string;
  paymentMethod?: 'cash' | 'online' | 'card' | 'bank_transfer' | 'upi';
  specialInstructions?: string;
  referenceCustomer?: string;

  // Workflow status
  status?: 'active' | 'completed' | 'canceled';
  canceledAt?: string;
  cancelReason?: string;

  // Financial summaries (auto-calculated)
  totalPrice?: number; // Sum of all item priceAfterBargain
  totalBookingAmount?: number; // Sum of all bookingAmount
  totalAdvance?: number; // Sum of all advance payments
  totalFinalPayment?: number; // Sum of all finalPayment
  totalPaid?: number; // Sum of all totalPaid
  totalPending?: number; // Sum of all pending amounts
  totalSecurity?: number; // Sum of all securityAmount

  // Cost tracking
  totalTransportCost?: number; // Sum of all transportCost
  totalDryCleaningCost?: number; // Sum of all dryCleaningCost
  totalRepairCost?: number; // Sum of all repairCost
  totalOperationalCost?: number; // transportCost + dryCleaningCost + repairCost

  // Profit/Loss calculation
  grossProfit?: number; // totalPaid - totalPrice
  netProfit?: number; // grossProfit - totalOperationalCost

  // Workflow milestones
  workflowStage?: 'booking' | 'payment' | 'delivery' | 'usage' | 'return' | 'processing' | 'completed';

  // Notes and comments
  adminNotes?: string;
  customerNotes?: string;

  createdAt: string;
  updatedAt: string;
}