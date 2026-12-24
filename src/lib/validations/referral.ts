import { z } from 'zod';

export const createReferralSchema = z.object({
  patientId: z.string().uuid().optional(),
  newPatient: z
    .object({
      fullName: z.string().trim().min(2).max(120),
      age: z.number().int().min(0).max(125),
      sex: z.enum(['MALE', 'FEMALE', 'OTHER']),
      phone: z.string().trim().min(7).max(20),
      city: z.string().trim().min(2).max(80),
      abhaId: z.string().trim().max(40).optional().nullable(),
    })
    .optional(),
  consentGiven: z.literal(true, {
    message: 'Explicit patient consent is required before creating a referral.',
  }),
  specialty: z.string().trim().min(2).max(80),
  urgency: z.enum(['EMERGENCY', 'URGENT', 'ROUTINE']),
  triageSummary: z.string().trim().min(5).max(240),
  clinicalNotes: z.string().trim().min(5).max(2000),
  shortMessage: z.string().trim().max(500).optional().nullable(),
  prescriptionImageBase64: z.string().max(7_500_000).optional().nullable(),
  prescriptionMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional().nullable(),
  targetCity: z.string().trim().min(2).max(80),
  targetRadiusKm: z.number().int().min(5).max(5000).default(25),
  broadcastMode: z.enum(['ALL_MATCHING', 'WAVE_BASED', 'MANUAL_POOL']).default('ALL_MATCHING'),
  waveSize: z.number().int().min(1).max(100).default(20),
  manualDoctorIds: z.array(z.string().uuid()).optional(),
  timeoutSeconds: z.number().int().min(15).max(86400).optional(),
});

export const declineOfferSchema = z.object({
  reason: z.string().trim().max(300).optional().default('Slot unavailable'),
});

export const requestInfoSchema = z.object({
  note: z.string().trim().min(3).max(400),
});

export const patientSelectDoctorSchema = z.object({
  doctorId: z.string().uuid(),
});

export const updateReferralStatusSchema = z.object({
  status: z.enum(['ATTENDED', 'CLOSED', 'CANCELLED']),
  closureSummary: z.string().trim().max(1000).optional().nullable(),
});

export const updateVerificationSchema = z.object({
  doctorId: z.string().uuid(),
  action: z.enum(['VERIFY', 'REJECT', 'SUSPEND']),
  reviewNotes: z.string().trim().max(400).optional().default(''),
});

export const updateSystemSettingsSchema = z.object({
  default_wave_size: z.number().int().min(2).max(100),
  wave_escalation_minutes: z.number().int().min(1).max(60),
  urgent_timeout_minutes: z.number().int().min(5).max(180),
  routine_timeout_minutes: z.number().int().min(15).max(720),
  max_prescription_size_mb: z.number().int().min(1).max(10),
});

export const updateComplaintSchema = z.object({
  complaintId: z.string().uuid(),
  status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED']),
  resolutionNotes: z.string().trim().max(500).optional().default(''),
});

export const createComplaintSchema = z.object({
  referralId: z.string().uuid().optional().nullable(),
  againstDoctorId: z.string().uuid().optional().nullable(),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(1000),
});

export const createAdminDoctorSchema = z.object({
  fullName: z.string().trim().min(2, 'Doctor full name is required.').max(120),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  phone: z.string().trim().min(7, 'Please provide a valid phone number.').max(20),
  role: z.enum(['RECEIVING_DOCTOR', 'REFERRING_DOCTOR']).default('RECEIVING_DOCTOR'),
  facilityId: z.string().uuid('Please select a valid facility.'),
  registrationNumber: z
    .string()
    .trim()
    .min(3, 'Medical registration number is required.')
    .max(60),
  specialty: z.string().trim().min(2, 'Please select a specialty.').max(80),
  subSpecialty: z.string().trim().max(120).optional().default(''),
  experienceYears: z.coerce
    .number()
    .int()
    .min(0, 'Experience cannot be negative.')
    .max(70, 'Experience must be 70 years or less.'),
  consultationFeeInr: z.coerce
    .number()
    .int()
    .min(0, 'Consultation fee cannot be negative.')
    .max(50000, 'Consultation fee must be ₹50,000 or less.'),
  city: z.string().trim().min(2, 'City is required.').max(80),
  acceptingReferrals: z.boolean().default(true),
  verificationStatus: z.enum(['VERIFIED', 'PENDING']).default('VERIFIED'),
  credentialDocumentType: z.string().trim().max(160).optional().nullable(),
});


export const adminAssignDoctorSchema = z.object({
  doctorId: z.string().uuid('Please select a verified doctor.'),
  note: z.string().trim().max(400).optional().default(''),
});
