import { count } from 'drizzle-orm';
import { db, ensureLocalSchema } from './index.ts';
import {
  complaintCases,
  consentRecords,
  credentialEvidence,
  doctorProfiles,
  facilities,
  notifications,
  patients,
  referralEvents,
  referralOffers,
  referrals,
  systemSettings,
  userAccounts,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  await ensureLocalSchema();
  const existing = await db.select({ value: count() }).from(doctorProfiles);
  if ((existing[0]?.value ?? 0) > 0) {
    return;
  }

  // 1. System Settings
  await db
    .insert(systemSettings)
    .values({
      key: 'broadcast_rules',
      value: {
        default_wave_size: 20,
        wave_escalation_minutes: 5,
        urgent_timeout_minutes: 20,
        routine_timeout_minutes: 120,
        max_prescription_size_mb: 5,
      },
    })
    .onConflictDoNothing();

  // 2. Facilities (5 verified + 1 pending)
  const insertedFacilities = await db
    .insert(facilities)
    .values([
      {
        name: "St. Martha's Clinical Hub",
        type: 'CLINIC',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Nrupathunga Road, Sampangi Rama Nagar, Bengaluru 560001',
        lat: 12.9716,
        lng: 77.5946,
        emergencyPhone: '+91-80-2227-5081',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Manipal Heart & Multispecialty Institute',
        type: 'HOSPITAL',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '98 HAL Old Airport Road, Bengaluru 560017',
        lat: 12.9592,
        lng: 77.648,
        emergencyPhone: '+91-80-2502-4444',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Narayana Institute of Cardiac Sciences',
        type: 'HOSPITAL',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '258/A Bommasandra Industrial Area, Hosur Road, Bengaluru 560099',
        lat: 12.8114,
        lng: 77.6946,
        emergencyPhone: '+91-80-7122-2222',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Lilavati Tertiary Care Centre',
        type: 'HOSPITAL',
        city: 'Mumbai',
        state: 'Maharashtra',
        address: 'A-791 Bandra Reclamation, Bandra West, Mumbai 400050',
        lat: 19.051,
        lng: 72.8286,
        emergencyPhone: '+91-22-2675-1000',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Indraprastha Apollo Referral Hospital',
        type: 'HOSPITAL',
        city: 'New Delhi',
        state: 'Delhi',
        address: 'Sarita Vihar, Delhi Mathura Road, New Delhi 110076',
        lat: 28.5404,
        lng: 77.2836,
        emergencyPhone: '+91-11-2692-5858',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Deccan Care Medical Centre',
        type: 'HOSPITAL',
        city: 'Hyderabad',
        state: 'Telangana',
        address: 'Banjara Hills Road No. 12, Hyderabad 500034',
        lat: 17.4156,
        lng: 78.4347,
        emergencyPhone: '+91-40-4488-5000',
        verificationStatus: 'VERIFIED',
      },
      {
        name: 'Sahyadri Specialty Clinic',
        type: 'CLINIC',
        city: 'Pune',
        state: 'Maharashtra',
        address: 'Plot 30C Karve Road, Deccan Gymkhana, Pune 411004',
        lat: 18.5158,
        lng: 73.8414,
        emergencyPhone: '+91-20-6721-3000',
        verificationStatus: 'PENDING',
      },
    ])
    .returning();

  const facMap = Object.fromEntries(insertedFacilities.map((f) => [f.name, f]));

  // 3. User Accounts (Doctors, Patients, Admin)
  const insertedUsers = await db
    .insert(userAccounts)
    .values([
      {
        email: 'dr.sharma@nhfr.demo.in',
        phone: '+91-00000-00000',
        fullName: 'Dr. Arjun Sharma',
        role: 'REFERRING_DOCTOR',
      },
      {
        email: 'dr.patel@nhfr.demo.in',
        phone: '+91-00000-00001',
        fullName: 'Dr. Kavita Patel',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.nair@nhfr.demo.in',
        phone: '+91-00000-00002',
        fullName: 'Dr. Vikram Nair',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.iyer@nhfr.demo.in',
        phone: '+91-00000-00003',
        fullName: 'Dr. Ananya Iyer',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.malhotra@nhfr.demo.in',
        phone: '+91-00000-00004',
        fullName: 'Dr. Kabir Malhotra',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.menon@nhfr.demo.in',
        phone: '+91-00000-00005',
        fullName: 'Dr. Rajesh Menon',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.kapoor@nhfr.demo.in',
        phone: '+91-00000-00006',
        fullName: 'Dr. Sneha Kapoor',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.bose@nhfr.demo.in',
        phone: '+91-00000-00007',
        fullName: 'Dr. Devika Bose',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.reddy@nhfr.demo.in',
        phone: '+91-00000-00008',
        fullName: 'Dr. Karthik Reddy',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.verma.doc@nhfr.demo.in',
        phone: '+91-00000-00009',
        fullName: 'Dr. Neha Verma',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.joshi@nhfr.demo.in',
        phone: '+91-00000-00010',
        fullName: 'Dr. Pranav Joshi',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.subramanian@nhfr.demo.in',
        phone: '+91-00000-00011',
        fullName: 'Dr. Meenakshi Subramanian',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.chatterjee@nhfr.demo.in',
        phone: '+91-00000-00012',
        fullName: 'Dr. Suman Chatterjee',
        role: 'RECEIVING_DOCTOR',
      },
      // Pending verification doctors (2)
      {
        email: 'dr.deshmukh@nhfr.demo.in',
        phone: '+91-00000-00013',
        fullName: 'Dr. Ritu Deshmukh',
        role: 'RECEIVING_DOCTOR',
      },
      {
        email: 'dr.rao@nhfr.demo.in',
        phone: '+91-00000-00014',
        fullName: 'Dr. Siddharth Rao',
        role: 'RECEIVING_DOCTOR',
      },
      // Patients & Admin
      {
        email: 'aarav.mehta@nhfr.demo.in',
        phone: '+91-00000-00015',
        fullName: 'Aarav Mehta',
        role: 'PATIENT',
      },
      {
        email: 'meera.krishnan@nhfr.demo.in',
        phone: '+91-00000-00016',
        fullName: 'Meera Krishnan',
        role: 'PATIENT',
      },
      {
        email: 'rohan.verma@nhfr.demo.in',
        phone: '+91-00000-00017',
        fullName: 'Rohan Verma',
        role: 'PATIENT',
      },
      {
        email: 'admin@nhfr.gov.demo.in',
        phone: '+91-00000-00018',
        fullName: 'Dr. Vandana Kulkarni (NHFR Governance)',
        role: 'PLATFORM_ADMIN',
      },
    ])
    .returning();

  const userByEmail = Object.fromEntries(insertedUsers.map((u) => [u.email, u]));

  // 4. Doctor Profiles (13 Verified including Referring + 12 Receiving + 2 Pending)
  const insertedDoctors = await db
    .insert(doctorProfiles)
    .values([
      {
        userId: userByEmail['dr.sharma@nhfr.demo.in'].id,
        facilityId: facMap["St. Martha's Clinical Hub"].id,
        registrationNumber: 'KMC-2011-04812',
        specialty: 'General Medicine',
        subSpecialty: 'Primary Triage & Internal Medicine',
        experienceYears: 14,
        consultationFeeInr: 600,
        city: 'Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
        acceptingReferrals: false,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.9',
      },
      {
        userId: userByEmail['dr.patel@nhfr.demo.in'].id,
        facilityId: facMap['Manipal Heart & Multispecialty Institute'].id,
        registrationNumber: 'KMC-2009-03194',
        specialty: 'Cardiology',
        subSpecialty: 'Interventional Cardiology & Electrophysiology',
        experienceYears: 16,
        consultationFeeInr: 1200,
        city: 'Bengaluru',
        lat: 12.9592,
        lng: 77.648,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.9',
      },
      {
        userId: userByEmail['dr.nair@nhfr.demo.in'].id,
        facilityId: facMap['Narayana Institute of Cardiac Sciences'].id,
        registrationNumber: 'KMC-2012-06520',
        specialty: 'Cardiology',
        subSpecialty: 'Heart Failure & Echocardiography',
        experienceYears: 13,
        consultationFeeInr: 1000,
        city: 'Bengaluru',
        lat: 12.8114,
        lng: 77.6946,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      {
        userId: userByEmail['dr.iyer@nhfr.demo.in'].id,
        facilityId: facMap['Manipal Heart & Multispecialty Institute'].id,
        registrationNumber: 'KMC-2014-08211',
        specialty: 'Orthopedics',
        subSpecialty: 'Sports Injury & Arthroscopy',
        experienceYears: 11,
        consultationFeeInr: 900,
        city: 'Bengaluru',
        lat: 12.9592,
        lng: 77.648,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      {
        userId: userByEmail['dr.malhotra@nhfr.demo.in'].id,
        facilityId: facMap['Indraprastha Apollo Referral Hospital'].id,
        registrationNumber: 'DMC-2008-19442',
        specialty: 'Neurology',
        subSpecialty: 'Stroke & Neurovascular Care',
        experienceYears: 17,
        consultationFeeInr: 1500,
        city: 'New Delhi',
        lat: 28.5404,
        lng: 77.2836,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.9',
      },
      {
        userId: userByEmail['dr.menon@nhfr.demo.in'].id,
        facilityId: facMap['Narayana Institute of Cardiac Sciences'].id,
        registrationNumber: 'KMC-2010-05419',
        specialty: 'Cardiology',
        subSpecialty: 'Preventive & Structural Cardiology',
        experienceYears: 15,
        consultationFeeInr: 1100,
        city: 'Bengaluru',
        lat: 12.8114,
        lng: 77.6946,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.7',
      },
      {
        userId: userByEmail['dr.kapoor@nhfr.demo.in'].id,
        facilityId: facMap['Lilavati Tertiary Care Centre'].id,
        registrationNumber: 'MMC-2013-77210',
        specialty: 'Cardiology',
        subSpecialty: 'Cardiac Imaging & Arrhythmia',
        experienceYears: 12,
        consultationFeeInr: 1400,
        city: 'Mumbai',
        lat: 19.051,
        lng: 72.8286,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      {
        userId: userByEmail['dr.bose@nhfr.demo.in'].id,
        facilityId: facMap['Manipal Heart & Multispecialty Institute'].id,
        registrationNumber: 'KMC-2015-09341',
        specialty: 'Oncology',
        subSpecialty: 'Medical & Hemato-Oncology',
        experienceYears: 10,
        consultationFeeInr: 1300,
        city: 'Bengaluru',
        lat: 12.9592,
        lng: 77.648,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.9',
      },
      {
        userId: userByEmail['dr.reddy@nhfr.demo.in'].id,
        facilityId: facMap['Deccan Care Medical Centre'].id,
        registrationNumber: 'TSMC-2011-44120',
        specialty: 'Cardiology',
        subSpecialty: 'Coronary Intervention',
        experienceYears: 14,
        consultationFeeInr: 950,
        city: 'Hyderabad',
        lat: 17.4156,
        lng: 78.4347,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.7',
      },
      {
        userId: userByEmail['dr.verma.doc@nhfr.demo.in'].id,
        facilityId: facMap['Indraprastha Apollo Referral Hospital'].id,
        registrationNumber: 'DMC-2016-28831',
        specialty: 'Pediatrics',
        subSpecialty: 'Pediatric Pulmonology',
        experienceYears: 9,
        consultationFeeInr: 850,
        city: 'New Delhi',
        lat: 28.5404,
        lng: 77.2836,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      {
        userId: userByEmail['dr.joshi@nhfr.demo.in'].id,
        facilityId: facMap['Lilavati Tertiary Care Centre'].id,
        registrationNumber: 'MMC-2011-62109',
        specialty: 'Orthopedics',
        subSpecialty: 'Joint Replacement & Spine',
        experienceYears: 14,
        consultationFeeInr: 1250,
        city: 'Mumbai',
        lat: 19.051,
        lng: 72.8286,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      {
        userId: userByEmail['dr.subramanian@nhfr.demo.in'].id,
        facilityId: facMap['Narayana Institute of Cardiac Sciences'].id,
        registrationNumber: 'TNMC-2013-91023',
        specialty: 'Neurology',
        subSpecialty: 'Epilepsy & Movement Disorders',
        experienceYears: 12,
        consultationFeeInr: 1100,
        city: 'Bengaluru',
        lat: 12.8114,
        lng: 77.6946,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.7',
      },
      {
        userId: userByEmail['dr.chatterjee@nhfr.demo.in'].id,
        facilityId: facMap['Deccan Care Medical Centre'].id,
        registrationNumber: 'WBMC-2010-33219',
        specialty: 'Gastroenterology',
        subSpecialty: 'Hepatology & Therapeutic Endoscopy',
        experienceYears: 15,
        consultationFeeInr: 1050,
        city: 'Hyderabad',
        lat: 17.4156,
        lng: 78.4347,
        acceptingReferrals: true,
        verificationStatus: 'VERIFIED',
        ratingAvg: '4.8',
      },
      // 2 Pending Applications
      {
        userId: userByEmail['dr.deshmukh@nhfr.demo.in'].id,
        facilityId: facMap['Sahyadri Specialty Clinic'].id,
        registrationNumber: 'MMC-2018-99401',
        specialty: 'Cardiology',
        subSpecialty: 'Non-Invasive Cardiology',
        experienceYears: 7,
        consultationFeeInr: 800,
        city: 'Pune',
        lat: 18.5158,
        lng: 73.8414,
        acceptingReferrals: true,
        verificationStatus: 'PENDING',
        ratingAvg: '4.6',
      },
      {
        userId: userByEmail['dr.rao@nhfr.demo.in'].id,
        facilityId: facMap['Deccan Care Medical Centre'].id,
        registrationNumber: 'TSMC-2019-78214',
        specialty: 'Orthopedics',
        subSpecialty: 'Trauma & Fracture Care',
        experienceYears: 6,
        consultationFeeInr: 750,
        city: 'Hyderabad',
        lat: 17.4156,
        lng: 78.4347,
        acceptingReferrals: true,
        verificationStatus: 'PENDING',
        ratingAvg: '4.5',
      },
    ])
    .returning();

  const docByEmail = Object.fromEntries(
    insertedDoctors.map((d) => {
      const user = insertedUsers.find((u) => u.id === d.userId)!;
      return [user.email, d];
    }),
  );

  // Credential Evidence for Pending Applications
  await db.insert(credentialEvidence).values([
    {
      doctorId: docByEmail['dr.deshmukh@nhfr.demo.in'].id,
      facilityId: facMap['Sahyadri Specialty Clinic'].id,
      documentType: 'NMC State Medical Council Registration & DM Cardiology Certificate',
      storagePath: 'credentials/mmc-2018-99401-nmc.pdf',
      status: 'PENDING',
      reviewNotes: 'Awaiting primary NMC registry cross-check.',
    },
    {
      doctorId: docByEmail['dr.rao@nhfr.demo.in'].id,
      facilityId: facMap['Deccan Care Medical Centre'].id,
      documentType: 'TSMC Registration & MS Orthopedics Degree',
      storagePath: 'credentials/tsmc-2019-78214-ms.pdf',
      status: 'PENDING',
      reviewNotes: 'Facility affiliation confirmed; certificate pending review.',
    },
  ]);

  // 5. Patients (3)
  const insertedPatients = await db
    .insert(patients)
    .values([
      {
        userId: userByEmail['aarav.mehta@nhfr.demo.in'].id,
        fullName: 'Aarav Mehta',
        age: 46,
        sex: 'MALE',
        phone: '+91-00000-00015',
        city: 'Bengaluru',
        abhaId: 'DEMO-0000-0000',
      },
      {
        userId: userByEmail['meera.krishnan@nhfr.demo.in'].id,
        fullName: 'Meera Krishnan',
        age: 62,
        sex: 'FEMALE',
        phone: '+91-00000-00016',
        city: 'Bengaluru',
        abhaId: 'DEMO-0000-0001',
      },
      {
        userId: userByEmail['rohan.verma@nhfr.demo.in'].id,
        fullName: 'Rohan Verma',
        age: 34,
        sex: 'MALE',
        phone: '+91-00000-00017',
        city: 'Mumbai',
        abhaId: 'DEMO-0000-0002',
      },
    ])
    .returning();

  const patientMap = Object.fromEntries(insertedPatients.map((p) => [p.fullName, p]));

  const now = new Date();
  const minFromNow = (m: number) => new Date(now.getTime() + m * 60_000);
  const minAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  // 6. 4 Pre-Seeded Referrals across BROADCASTING, ACCEPTED, PATIENT_CHOICE_OPEN, CLOSED
  const insertedReferrals = await db
    .insert(referrals)
    .values([
      {
        referralCode: 'NHFR-2026-04821',
        patientId: patientMap['Aarav Mehta'].id,
        referringDoctorId: docByEmail['dr.sharma@nhfr.demo.in'].id,
        specialty: 'Cardiology',
        urgency: 'URGENT',
        triageSummary: '46M, intermittent palpitations & exertional chest tightness; 12-lead ECG attached',
        clinicalNotes:
          'Patient Aarav Mehta presents with 2 weeks of episodic palpitations and mild dyspnea on exertion. BP 138/86 mmHg, HR 82 bpm. Resting 12-lead ECG shows sinus rhythm without acute ST changes. Needs Holter evaluation and specialist cardiology opinion.',
        shortMessage:
          'Patient had transient palpitations yesterday; 12-lead ECG attached in Rx. Prefers morning OPD slot if available.',
        prescriptionImagePath: 'seeded://prescription_cardiology_rx',
        targetCity: 'Bengaluru',
        targetRadiusKm: 35,
        broadcastMode: 'WAVE_BASED',
        waveSize: 10,
        currentWave: 1,
        totalNotifiedCount: 4,
        status: 'BROADCASTING',
        assignedDoctorId: null,
        responseDeadlineAt: minFromNow(18),
        createdAt: minAgo(2),
        updatedAt: minAgo(2),
      },
      {
        referralCode: 'NHFR-2026-04819',
        patientId: patientMap['Meera Krishnan'].id,
        referringDoctorId: docByEmail['dr.sharma@nhfr.demo.in'].id,
        specialty: 'Orthopedics',
        urgency: 'ROUTINE',
        triageSummary: '62F, chronic right knee pain (4 mos), effusion, failed conservative PT/NSAIDs',
        clinicalNotes:
          'Patient Meera Krishnan has persistent lateral joint-line tenderness and positive McMurray test following twisting injury. Needs MRI Right Knee review and arthroscopic surgical evaluation.',
        shortMessage: 'Right knee MRI advised; patient has mild hypertension controlled on Amlodipine 5mg.',
        prescriptionImagePath: 'seeded://prescription_ortho_rx',
        targetCity: 'Bengaluru',
        targetRadiusKm: 25,
        broadcastMode: 'ALL_MATCHING',
        waveSize: 20,
        currentWave: 1,
        totalNotifiedCount: 2,
        status: 'ACCEPTED',
        assignedDoctorId: docByEmail['dr.iyer@nhfr.demo.in'].id,
        responseDeadlineAt: minFromNow(75),
        acceptedAt: minAgo(32),
        createdAt: minAgo(45),
        updatedAt: minAgo(32),
      },
      {
        referralCode: 'NHFR-2026-04815',
        patientId: patientMap['Aarav Mehta'].id,
        referringDoctorId: docByEmail['dr.sharma@nhfr.demo.in'].id,
        specialty: 'Cardiology',
        urgency: 'URGENT',
        triageSummary: '46M, elevated LDL & borderline LVH on screening echo; needs lipid/cardiac optimization',
        clinicalNotes:
          'Aarav Mehta requires comprehensive preventive cardiology consultation for statin titration and stress echo clearance. Broadcast window closed with zero clinician confirmations—unlocked for Patient-Choice Fallback.',
        shortMessage: 'Please review attached baseline cardiology summary and advise treadmill stress test.',
        prescriptionImagePath: 'seeded://prescription_cardiology_rx',
        targetCity: 'Bengaluru',
        targetRadiusKm: 50,
        broadcastMode: 'ALL_MATCHING',
        waveSize: 20,
        currentWave: 1,
        totalNotifiedCount: 3,
        status: 'PATIENT_CHOICE_OPEN',
        assignedDoctorId: null,
        responseDeadlineAt: minAgo(10),
        createdAt: minAgo(35),
        updatedAt: minAgo(10),
      },
      {
        referralCode: 'NHFR-2026-04802',
        patientId: patientMap['Rohan Verma'].id,
        referringDoctorId: docByEmail['dr.sharma@nhfr.demo.in'].id,
        specialty: 'Neurology',
        urgency: 'ROUTINE',
        triageSummary: '34M, recurrent migraine with visual aura refractory to first-line prophylaxis',
        clinicalNotes:
          'Rohan Verma experienced 4 episodes/month of throbbing hemicranial headache preceded by scintillating scotoma. Referred for neurologist-led preventive therapy.',
        shortMessage: 'Brain MRI normal last month; seeking CGRP or topiramate titration plan.',
        prescriptionImagePath: null,
        targetCity: 'All India',
        targetRadiusKm: 5000,
        broadcastMode: 'ALL_MATCHING',
        waveSize: 20,
        currentWave: 1,
        totalNotifiedCount: 2,
        status: 'CLOSED',
        assignedDoctorId: docByEmail['dr.malhotra@nhfr.demo.in'].id,
        responseDeadlineAt: minAgo(240),
        acceptedAt: minAgo(310),
        attendedAt: minAgo(140),
        closedAt: minAgo(110),
        closureSummary:
          'Patient evaluated in OPD. Started on Propranolol LA 40mg OD with headache diary; follow-up teleconsult scheduled in 6 weeks with Dr. Sharma.',
        createdAt: minAgo(320),
        updatedAt: minAgo(110),
      },
    ])
    .returning();

  const refByCode = Object.fromEntries(insertedReferrals.map((r) => [r.referralCode, r]));

  // Consent Records
  await db.insert(consentRecords).values(
    insertedReferrals.map((r) => ({
      patientId: r.patientId,
      referralId: r.id,
      consentGiven: true,
      scope: 'REFERRAL_AND_PRESCRIPTION_SHARING',
      capturedBy: userByEmail['dr.sharma@nhfr.demo.in'].id,
      capturedAt: r.createdAt,
    })),
  );

  // Referral Offers
  await db.insert(referralOffers).values([
    // Broadcasting referral NHFR-2026-04821 -> Dr. Patel, Dr. Nair, Dr. Menon, Dr. Kapoor
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      targetDoctorId: docByEmail['dr.patel@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'PENDING',
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      targetDoctorId: docByEmail['dr.nair@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'VIEWED',
      viewedAt: minAgo(1),
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      targetDoctorId: docByEmail['dr.menon@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'DECLINED',
      declineReason: 'Cath lab procedure schedule full today',
      respondedAt: minAgo(1),
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      targetDoctorId: docByEmail['dr.kapoor@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'PENDING',
    },
    // Accepted referral NHFR-2026-04819
    {
      referralId: refByCode['NHFR-2026-04819'].id,
      targetDoctorId: docByEmail['dr.iyer@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'ACCEPTED',
      viewedAt: minAgo(35),
      respondedAt: minAgo(32),
    },
    {
      referralId: refByCode['NHFR-2026-04819'].id,
      targetDoctorId: docByEmail['dr.joshi@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'EXPIRED_CLAIMED',
      respondedAt: minAgo(32),
    },
    // Patient Choice Open referral NHFR-2026-04815
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      targetDoctorId: docByEmail['dr.patel@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'TIMED_OUT',
      respondedAt: minAgo(10),
    },
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      targetDoctorId: docByEmail['dr.nair@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'TIMED_OUT',
      respondedAt: minAgo(10),
    },
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      targetDoctorId: docByEmail['dr.menon@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'DECLINED',
      declineReason: 'Out of city conference',
      respondedAt: minAgo(20),
    },
    // Closed referral NHFR-2026-04802
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      targetDoctorId: docByEmail['dr.malhotra@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'ACCEPTED',
      viewedAt: minAgo(315),
      respondedAt: minAgo(310),
    },
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      targetDoctorId: docByEmail['dr.subramanian@nhfr.demo.in'].id,
      waveNumber: 1,
      status: 'EXPIRED_CLAIMED',
      respondedAt: minAgo(310),
    },
  ]);

  // Referral Audit Events
  await db.insert(referralEvents).values([
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      actorId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      actorRole: 'REFERRING_DOCTOR',
      eventType: 'CREATED',
      metadata: { specialty: 'Cardiology', urgency: 'URGENT', broadcastMode: 'WAVE_BASED' },
      createdAt: minAgo(2),
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      actorId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      actorRole: 'REFERRING_DOCTOR',
      eventType: 'WAVE_DISPATCHED',
      metadata: { waveNumber: 1, notifiedCount: 4 },
      createdAt: minAgo(2),
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      actorId: userByEmail['dr.nair@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'OFFER_VIEWED',
      metadata: { doctorName: 'Dr. Vikram Nair' },
      createdAt: minAgo(1),
    },
    {
      referralId: refByCode['NHFR-2026-04821'].id,
      actorId: userByEmail['dr.menon@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'DECLINED',
      metadata: { reason: 'Cath lab procedure schedule full today' },
      createdAt: minAgo(1),
    },
    {
      referralId: refByCode['NHFR-2026-04819'].id,
      actorId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      actorRole: 'REFERRING_DOCTOR',
      eventType: 'CREATED',
      metadata: { specialty: 'Orthopedics', urgency: 'ROUTINE' },
      createdAt: minAgo(45),
    },
    {
      referralId: refByCode['NHFR-2026-04819'].id,
      actorId: userByEmail['dr.iyer@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'ACCEPTED',
      metadata: { doctorName: 'Dr. Ananya Iyer', facility: 'Manipal Heart & Multispecialty Institute' },
      createdAt: minAgo(32),
    },
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      actorId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      actorRole: 'REFERRING_DOCTOR',
      eventType: 'CREATED',
      metadata: { specialty: 'Cardiology', urgency: 'URGENT' },
      createdAt: minAgo(35),
    },
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      actorId: userByEmail['admin@nhfr.gov.demo.in'].id,
      actorRole: 'SYSTEM',
      eventType: 'PATIENT_FALLBACK_UNLOCKED',
      metadata: { reason: 'Response window expired with zero clinician acceptances' },
      createdAt: minAgo(10),
    },
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      actorId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      actorRole: 'REFERRING_DOCTOR',
      eventType: 'CREATED',
      metadata: { specialty: 'Neurology', urgency: 'ROUTINE' },
      createdAt: minAgo(320),
    },
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      actorId: userByEmail['dr.malhotra@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'ACCEPTED',
      metadata: { doctorName: 'Dr. Kabir Malhotra' },
      createdAt: minAgo(310),
    },
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      actorId: userByEmail['dr.malhotra@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'ATTENDED',
      metadata: { note: 'Patient checked in at Apollo Neurology OPD' },
      createdAt: minAgo(140),
    },
    {
      referralId: refByCode['NHFR-2026-04802'].id,
      actorId: userByEmail['dr.malhotra@nhfr.demo.in'].id,
      actorRole: 'RECEIVING_DOCTOR',
      eventType: 'CLOSED',
      metadata: { note: 'Closure summary recorded and shared with referring clinician' },
      createdAt: minAgo(110),
    },
  ]);

  // Initial Notifications
  await db.insert(notifications).values([
    {
      userId: userByEmail['dr.patel@nhfr.demo.in'].id,
      referralId: refByCode['NHFR-2026-04821'].id,
      channel: 'IN_APP',
      title: 'New Urgent Cardiology Referral',
      body: 'NHFR-2026-04821 (46M, Bengaluru) is live in your referral pool.',
      isRead: false,
    },
    {
      userId: userByEmail['dr.nair@nhfr.demo.in'].id,
      referralId: refByCode['NHFR-2026-04821'].id,
      channel: 'IN_APP',
      title: 'New Urgent Cardiology Referral',
      body: 'NHFR-2026-04821 (46M, Bengaluru) is awaiting first specialist confirmation.',
      isRead: false,
    },
    {
      userId: userByEmail['aarav.mehta@nhfr.demo.in'].id,
      referralId: refByCode['NHFR-2026-04815'].id,
      channel: 'IN_APP',
      title: 'Choose Your Cardiologist',
      body: 'Referral NHFR-2026-04815 is open for your direct specialist selection.',
      isRead: false,
    },
    {
      userId: userByEmail['dr.sharma@nhfr.demo.in'].id,
      referralId: refByCode['NHFR-2026-04819'].id,
      channel: 'IN_APP',
      title: 'Referral Accepted',
      body: 'Dr. Ananya Iyer accepted NHFR-2026-04819 (Meera Krishnan).',
      isRead: false,
    },
  ]);

  // Sample Complaint Case
  await db.insert(complaintCases).values([
    {
      referralId: refByCode['NHFR-2026-04815'].id,
      reporterId: userByEmail['aarav.mehta@nhfr.demo.in'].id,
      againstDoctorId: null,
      category: 'Delayed Response',
      description: 'Urgent cardiology broadcast timed out during afternoon clinic hours without an initial confirmation.',
      status: 'UNDER_REVIEW',
      resolutionNotes: 'Wave escalation threshold being reviewed by governance team.',
    },
  ]);
}
