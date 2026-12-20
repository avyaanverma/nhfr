export type UserRole =
  | 'REFERRING_DOCTOR'
  | 'RECEIVING_DOCTOR'
  | 'FACILITY_ADMIN'
  | 'PATIENT'
  | 'VERIFICATION_REVIEWER'
  | 'PLATFORM_ADMIN';

export type ReferralUrgency = 'EMERGENCY' | 'URGENT' | 'ROUTINE';

export type BroadcastMode = 'ALL_MATCHING' | 'WAVE_BASED' | 'MANUAL_POOL';

export type ReferralStatus =
  | 'BROADCASTING'
  | 'ACCEPTED'
  | 'PATIENT_CHOICE_OPEN'
  | 'PATIENT_SELECTED'
  | 'ATTENDED'
  | 'CLOSED'
  | 'EMERGENCY_BYPASS'
  | 'CANCELLED';

export type OfferStatus =
  | 'PENDING'
  | 'VIEWED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'INFO_REQUESTED'
  | 'EXPIRED_CLAIMED'
  | 'TIMED_OUT';

export type DemoPersonaKey =
  | 'dr_sharma'
  | 'dr_patel'
  | 'dr_nair'
  | 'patient_aarav'
  | 'nhfr_admin';

export interface ActiveActor {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  doctorProfileId?: string | null;
  patientId?: string | null;
  personaKey?: DemoPersonaKey | null;
  isFirebaseAuthenticated?: boolean;
}

export interface DirectoryDoctor {
  id: string;
  userId: string;
  fullName: string;
  facilityId: string;
  facilityName: string;
  facilityType: string;
  facilityAddress: string;
  emergencyPhone: string;
  registrationNumber: string;
  specialty: string;
  subSpecialty: string;
  experienceYears: number;
  consultationFeeInr: number;
  city: string;
  state: string;
  acceptingReferrals: boolean;
  verificationStatus: string;
  ratingAvg: string;
}

export interface ReferralSummary {
  id: string;
  referralCode: string;
  specialty: string;
  urgency: ReferralUrgency;
  triageSummary: string;
  targetCity: string;
  targetRadiusKm: number;
  broadcastMode: BroadcastMode;
  waveSize: number;
  currentWave: number;
  totalNotifiedCount: number;
  status: ReferralStatus;
  responseDeadlineAt: string;
  acceptedAt: string | null;
  attendedAt: string | null;
  closedAt: string | null;
  closureSummary: string | null;
  createdAt: string;
  hasPrescription: boolean;
  hasShortMessage: boolean;
  // Masked for non-assigned receiving doctors during broadcast
  piiUnlocked: boolean;
  patient: {
    id: string;
    fullName: string | null;
    age: number;
    sex: string;
    phone: string | null;
    city: string;
    abhaId: string | null;
  };
  clinicalNotes: string | null;
  shortMessage: string | null;
  referringDoctor: {
    id: string;
    fullName: string;
    facilityName: string;
    city: string;
    phone?: string | null;
  };
  assignedDoctor: {
    id: string;
    fullName: string;
    facilityName: string;
    facilityAddress: string;
    specialty: string;
    city: string;
    phone: string;
    consultationFeeInr: number;
  } | null;
  offerStats: {
    notified: number;
    viewed: number;
    declined: number;
    infoRequested: number;
  };
}

export interface ReferralEventItem {
  id: string;
  referralId: string;
  actorId: string;
  actorRole: string;
  eventType: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ProviderOfferItem {
  offerId: string;
  referralId: string;
  referralCode: string;
  offerStatus: OfferStatus;
  waveNumber: number;
  specialty: string;
  urgency: ReferralUrgency;
  triageSummary: string;
  targetCity: string;
  responseDeadlineAt: string;
  hasPrescription: boolean;
  hasShortMessage: boolean;
  patientAge: number;
  patientSex: string;
  patientCity: string;
  referringFacility: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  referralId: string | null;
  channel: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface SystemRules {
  default_wave_size: number;
  wave_escalation_minutes: number;
  urgent_timeout_minutes: number;
  routine_timeout_minutes: number;
  max_prescription_size_mb: number;
}
