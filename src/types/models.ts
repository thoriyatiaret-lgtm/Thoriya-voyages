import type { Timestamp } from 'firebase/firestore';

export type Language = 'ar' | 'fr';
export type UserRole = 'admin' | 'employee' | 'customer';
export type OfferStatus = 'draft' | 'published' | 'archived';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type PaymentMethod = 'ccp' | 'baridimob' | 'cash';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export type DocumentType = 'passport' | 'visa' | 'photo' | 'other';
export type LedgerType =
  | 'income'
  | 'expense'
  | 'refund'
  | 'customer_debt'
  | 'supplier_debt'
  | 'correction'
  | 'reversal';

export type ServiceRequestType =
  | 'umrah'
  | 'hajj'
  | 'international'
  | 'domestic'
  | 'flights'
  | 'hotels'
  | 'visas'
  | 'assistant_lead'
  | 'other';

export type ServiceRequestStatus =
  | 'new'
  | 'reviewing'
  | 'contacted'
  | 'awaiting_info'
  | 'quoted'
  | 'awaiting_payment'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  phone?: string;
  preferredLang: Language;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AgencySettings {
  agencyName: string;
  city?: string;
  addressAr?: string;
  addressFr?: string;
  phone?: string;
  whatsapp?: string;
  facebookUrl?: string;
  email?: string;
  ccpAccount?: string;
  ccpKey?: string;
  ccpHolder?: string;
  ccpEnabled?: boolean;
  baridimobRip?: string;
  baridimobEnabled?: boolean;
  paymentInstructionsAr?: string;
  paymentInstructionsFr?: string;
  workingHoursAr?: string;
  workingHoursFr?: string;
  openTime?: string; // e.g. "09:00"
  closeTime?: string; // e.g. "17:00"
  workingDays?: number[]; // 0=Sun .. 6=Sat
  assistantEnabled?: boolean;
  assistantWelcomeAr?: string;
  assistantWelcomeFr?: string;
  assistantInfoAr?: string;
  assistantInfoFr?: string;
  reviewsEnabled?: boolean;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface StaffAccessSettings {
  employeeEmails: string[];
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface StaffDirectoryEntry {
  id: string;
  slotLabel: string;
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceCategory {
  id: string;
  nameAr: string;
  nameFr: string;
  descriptionAr?: string;
  descriptionFr?: string;
  iconKey: string;
  sortOrder: number;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type OfferTemplateId =
  | 'umrah_cinematic'
  | 'international_city'
  | 'nature_adventure'
  | 'hotel_luxury'
  | 'domestic_voyage';

export interface OfferGalleryItem {
  url: string;
  captionAr?: string;
  captionFr?: string;
}

export interface OfferRoomOption {
  nameAr: string;
  nameFr?: string;
  priceDzd: number;
  noteAr?: string;
  noteFr?: string;
  beds?: string;
}

export interface OfferItineraryDay {
  day: number;
  titleAr: string;
  titleFr?: string;
  descriptionAr: string;
  descriptionFr?: string;
  imageUrl?: string;
}

export interface TravelOffer {
  id: string;
  titleAr: string;
  titleFr: string;
  subtitleAr?: string;
  subtitleFr?: string;
  categoryId: string;
  categoryLabelAr?: string;
  categoryLabelFr?: string;
  destinationAr: string;
  destinationFr: string;
  departureDate: string;
  returnDate: string;
  durationLabelAr?: string;
  durationLabelFr?: string;
  hotelNameAr?: string;
  hotelNameFr?: string;
  priceDzd: number;
  totalSeats: number;
  availableSeats: number;
  registeredCount?: number;
  roomTypes: string[];
  roomOptions?: OfferRoomOption[];
  descriptionAr?: string;
  descriptionFr?: string;
  inclusionsAr?: string[];
  inclusionsFr?: string[];
  exclusionsAr?: string[];
  exclusionsFr?: string[];
  programDetailsAr?: string;
  programDetailsFr?: string;
  itinerary?: OfferItineraryDay[];
  requiredDocsAr?: string;
  requiredDocsFr?: string;
  bookingTermsAr?: string;
  bookingTermsFr?: string;
  heroImageUrl?: string;
  imageUrl?: string;
  gallery?: OfferGalleryItem[];
  videoUrl?: string;
  templateId?: string;
  featured?: boolean;
  status: OfferStatus;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceRequest {
  id: string;
  requestRef: string;
  serviceType: ServiceRequestType;
  fullName: string;
  phone: string;
  city?: string;
  country?: string;
  offerId?: string;
  offerTitle?: string;
  notes?: string;

  // Flights
  departureCity?: string;
  destination?: string;
  tripDirection?: 'one_way' | 'round_trip';
  departureDate?: string;
  returnDate?: string;
  preferredAirline?: string;
  letAgencyChooseAirline?: boolean;
  adults?: number;
  children?: number;
  infants?: number;
  cabinClass?: 'economy' | 'business' | 'agency_choice';

  // Hotels
  hotelArea?: string;
  checkInDate?: string;
  checkOutDate?: string;
  roomsCount?: number;
  guestsCount?: number;
  hotelTier?: string;
  budgetScope?: 'per_night' | 'total_stay';
  budgetAmount?: string;
  specificHotelName?: string;
  letAgencyChooseHotel?: boolean;

  // Visas
  nationality?: string;
  visaType?: string;
  hasPassport?: boolean;
  travelersCount?: number;
  roomPreference?: string;

  // Assistant conversation summary
  assistantSummary?: string;

  // Workflow & staff management
  status: ServiceRequestStatus;
  assignedToUid?: string;
  assignedToName?: string;
  staffNotes?: string;
  quoteSummary?: string;
  quotePriceDzd?: number;
  requiredDocs?: string;
  nextSteps?: string;
  suggestedHotel?: string;
  suggestedHotelImage?: string;
  reviewTokenId?: string;
  source?: string;

  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceRequestEvent {
  id: string;
  requestId: string;
  action: string;
  note: string;
  actorUid: string;
  actorName: string;
  createdAt?: Timestamp;
}

export interface AssistantFaq {
  id: string;
  questionAr: string;
  questionFr: string;
  answerAr: string;
  answerFr: string;
  sortOrder: number;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TravelerExperience {
  id: string;
  customerName: string;
  serviceType: ServiceRequestType | string;
  destination: string;
  captionAr: string;
  captionFr?: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  coverUrl?: string;
  storagePath?: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReviewToken {
  id: string;
  sourceType: 'booking' | 'request';
  sourceId: string;
  sourceRef: string;
  serviceType: string;
  customerName: string;
  used: boolean;
  reviewId?: string;
  createdBy: string;
  createdAt?: Timestamp;
  usedAt?: Timestamp;
}

export interface ServiceReview {
  id: string;
  tokenId: string;
  sourceType: 'booking' | 'request';
  sourceId: string;
  sourceRef: string;
  serviceType: string;
  customerName: string;
  rating: number; // 1..5
  comment?: string;
  photoUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  featured: boolean;
  agencyReply?: string;
  reviewedBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PortalInvite {
  id: string;
  customerId: string;
  bookingId: string;
  bookingRef: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  destination?: string;
  travelDate?: string;
  used: boolean;
  claimedByUid?: string;
  createdBy: string;
  createdAt?: Timestamp;
  usedAt?: Timestamp;
}

export interface Customer {
  id: string;
  userId: string;
  portalInviteId?: string;
  fullName: string;
  phone: string;
  email: string;
  address?: string;
  passportNumber?: string;
  passportExpiry?: string;
  nationality?: string;
  notes?: string;
  passportVerified: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerDocument {
  id: string;
  customerId: string;
  customerUserId: string;
  bookingId?: string;
  docType: DocumentType;
  fileName: string;
  storagePath?: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: number;
  status: VerificationStatus;
  reviewNote?: string;
  uploadedBy: string;
  reviewedBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Booking {
  id: string;
  bookingRef: string;
  customerId: string;
  customerUserId: string;
  portalInviteId?: string;
  customerName: string;
  offerId: string;
  offerTitleAr?: string;
  offerTitleFr?: string;
  destination?: string;
  categoryId?: string;
  travelDate: string;
  returnDate?: string;
  travelerCount: number;
  roomType?: string;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  status: BookingStatus;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BookingHistoryEvent {
  id: string;
  bookingId: string;
  action: string;
  noteAr: string;
  noteFr: string;
  actorUid: string;
  actorName: string;
  createdAt?: Timestamp;
}

export interface PaymentSubmission {
  id: string;
  bookingId: string;
  bookingRef: string;
  customerId: string;
  customerUserId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  paymentDate: string;
  receiptUrl?: string;
  receiptStoragePath?: string;
  receiptFileName?: string;
  status: VerificationStatus;
  rejectionReason?: string;
  ledgerTransactionId?: string;
  submittedBy: string;
  reviewedBy?: string;
  reviewedByName?: string;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LedgerTransaction {
  id: string;
  txRef: string;
  type: LedgerType;
  amount: number;
  signedAmount: number;
  category: string;
  description: string;
  paymentMethod: PaymentMethod | 'bank' | 'adjustment';
  bookingId?: string;
  bookingRef?: string;
  customerId?: string;
  customerName?: string;
  paymentSubmissionId?: string;
  supplierName?: string;
  reversesTransactionId?: string;
  reversalReason?: string;
  recordedBy: string;
  recordedByName: string;
  transactionDate: string;
  createdAt?: Timestamp;
}

export interface Announcement {
  id: string;
  titleAr: string;
  titleFr: string;
  bodyAr: string;
  bodyFr: string;
  audience: 'all' | 'staff';
  pinned: boolean;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  recipientRole: 'staff' | 'customer';
  recipientUid: string;
  type: 'booking' | 'payment' | 'document' | 'announcement' | 'system' | 'request' | 'review';
  titleAr: string;
  titleFr: string;
  bodyAr: string;
  bodyFr: string;
  linkTab?: string;
  read: boolean;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summaryAr: string;
  summaryFr: string;
  createdAt?: Timestamp;
}

export type AppModule =
  | 'dashboard'
  | 'requests'
  | 'services'
  | 'offers'
  | 'customers'
  | 'bookings'
  | 'payments'
  | 'finance'
  | 'experiences'
  | 'reports'
  | 'employees'
  | 'notifications'
  | 'settings'
  | 'public_site';

export type CustomerPortalTab =
  | 'overview'
  | 'bookings'
  | 'payments'
  | 'documents'
  | 'announcements'
  | 'profile';
