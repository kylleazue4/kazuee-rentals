export type Page = "home" | "fleet" | "details" | "booking" | "login" | "register" | "bookingStatus" | "deliveryStatus" | "transactions" | "profile" | "adminLogin" | "admin" | "about" | "forgotPassword" | "resetPassword" | "license";

export type Section = "locations" | "howItWorks" | "contact";

export type Go = (page: Page | Section, carId?: number) => void;

export type Dates = { start: string; end: string };

export type IconName =
  | "arrow"
  | "calendar"
  | "car"
  | "chart"
  | "check"
  | "chevron"
  | "clock"
  | "dashboard"
  | "location"
  | "menu"
  | "route"
  | "search"
  | "shield"
  | "spark"
  | "users"
  | "x";

// A car as sent by the server (GET /api/vehicles).
export type Vehicle = {
  id: string;
  code: string;
  brand: string;
  model: string;
  type: string;
  year: number;
  color: string;
  plate: string;
  rate: number;
  status: string;
  image: string;
  description: string;
};

// A booking as sent by the server (GET /api/bookings/mine, POST /api/bookings).
export type BookingData = {
  id: string;
  code: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  vehicle: { id: string; brand: string; model: string };
  startDate: string;
  endDate: string;
  days: number;
  rentalFee: number;
  deliveryFee: number;
  total: number;
  fulfillment: "PICKUP" | "DELIVERY";
  status: string;
  paymentMethod: "IN_PERSON" | "ONLINE";
  updatedAt: string;
  paid: number;
  balance: number;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  payments: PaymentData[];
  delivery: { locationName: string; city: string; latitude: number; longitude: number; distanceKm: number; status: string; deliveredAt?: string | null } | null;
};

// A customer as sent by the server (GET /api/admin/customers).
export type CustomerData = { id: string; code: string; name: string; email: string; phone: string; city: string; bookings: number };

// A payment as sent by the server (it is part of every booking).
export type PaymentData = {
  code: string;
  amount: number;
  method: "IN_PERSON" | "ONLINE";
  notes: string;
  providerReference?: string;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  paidAt: string | null;
  createdAt: string;
};

// The logged-in person, as sent by the server (GET /api/me).
export type Me = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  role: "CUSTOMER" | "ADMIN";
  createdAt: string;
  license: LicenseSummary | null;
};

// Where a customer's driver's license stands (GET /api/me). The number is partly hidden.
export type LicenseSummary = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  origin: "LOCAL" | "FOREIGN";
  maskedNumber: string;
  expiryDate: string;
  expired: boolean;
  rejectionReason: string | null;
  submittedAt: string;
};

// Public business details, as sent by the server (GET /api/settings).
export type SiteSettings = {
  businessName: string;
  officeCity: string;
  supportEmail: string;
  supportPhone: string;
  deliveryRatePerKm: number;
  maxRentalDays: number;
  officeLat: number;
  officeLng: number;
  maxDeliveryKm: number;
};

// One line of the settings change log (admin only).
export type SettingChangeData = { id: string; key: string; oldValue: string | null; newValue: string; changedBy: string; createdAt: string };

// The report, as sent by the server (GET /api/admin/reports).
export type ReportData = {
  range: { from: string; to: string };
  money: { revenue: number; refunded: number; outstanding: number };
  bookings: {
    total: number;
    byStatus: { PENDING: number; APPROVED: number; REJECTED: number; CANCELLED: number; COMPLETED: number };
    fulfillment: { PICKUP: number; DELIVERY: number };
    paymentStatus: { UNPAID: number; PARTIAL: number; PAID: number };
  };
  monthly: { month: string; count: number }[];
  topVehicles: { code: string; name: string; bookings: number; days: number }[];
};

// The delivery price preview, as sent by the server (POST /api/delivery/quote).
export type DeliveryQuote = { lat: number; lng: number; distanceKm: number; minutes: number; fee: number; route: [number, number][] };
