/**
 * Demo patients for the demo clinic (local development only).
 *
 *   npm run db:seed:demo -w @clinifotos/api
 *
 * Portraits are read from prisma/demo-assets/<slug>.jpg when present (e.g. AI-generated faces of
 * people who do not exist); otherwise an illustrated portrait is generated so the seed works offline.
 * Every run recreates the demo patients, identified by the @demo.clinifotos.app e-mail domain.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { normalizeSearchText, CONSENT_TERMS, CURRENT_CONSENT_VERSION } from '@clinifotos/shared';
import { PrismaClient, type Gender } from '@prisma/client';
import sharp from 'sharp';
import { processPhoto } from '../src/core/storage/image-processing.js';
import { storage } from '../src/core/storage/storage.js';

const prisma = new PrismaClient();
const DEMO_DOMAIN = '@demo.clinifotos.app';
const ASSETS_DIR = path.resolve(import.meta.dirname, 'demo-assets');
const DAY = 86_400_000;

interface DemoPatient {
  slug: string;
  fullName: string;
  gender: Gender;
  birthDate: string;
  phone: string;
  /** Days from today; negative = overdue. */
  returnInDays: number | null;
  consent: boolean;
  sessions: { title: string; daysAgo: number; areas: string[]; notes?: string }[];
  look: { skin: string; hair: string; background: [string, string]; longHair: boolean };
}

const PATIENTS: DemoPatient[] = [
  {
    slug: 'juliana-ribeiro',
    fullName: 'Juliana Ribeiro',
    gender: 'FEMALE',
    birthDate: '1991-03-14',
    phone: '41998127345',
    returnInDays: 1,
    consent: true,
    sessions: [
      { title: 'Avaliação inicial', daysAgo: 62, areas: ['Rosto inteiro'] },
      {
        title: 'Toxina botulínica — terço superior',
        daysAgo: 48,
        areas: ['Testa', 'Glabela'],
        notes: '20U glabela, 10U frontal.',
      },
    ],
    look: { skin: '#e8b998', hair: '#3b2416', background: ['#c7d2fe', '#e0e7ff'], longHair: true },
  },
  {
    slug: 'camila-andrade',
    fullName: 'Camila Andrade',
    gender: 'FEMALE',
    birthDate: '1984-09-02',
    phone: '42999341210',
    returnInDays: -2,
    consent: true,
    sessions: [
      { title: 'Avaliação inicial', daysAgo: 44, areas: ['Lábios'] },
      {
        title: 'Preenchimento labial',
        daysAgo: 30,
        areas: ['Lábios'],
        notes: '1 ml ácido hialurônico.',
      },
    ],
    look: { skin: '#c68e6a', hair: '#1f140e', background: ['#fbcfe8', '#fdf2f8'], longHair: true },
  },
  {
    slug: 'fernanda-lopes',
    fullName: 'Fernanda Lopes',
    gender: 'FEMALE',
    birthDate: '1996-12-21',
    phone: '41987650098',
    returnInDays: 9,
    consent: false,
    sessions: [{ title: 'Avaliação inicial', daysAgo: 5, areas: ['Rosto inteiro'] }],
    look: { skin: '#f1cdb0', hair: '#a4552c', background: ['#bbf7d0', '#f0fdf4'], longHair: true },
  },
  {
    slug: 'patricia-moreira',
    fullName: 'Patrícia Moreira',
    gender: 'FEMALE',
    birthDate: '1972-06-08',
    phone: '42991187712',
    returnInDays: 21,
    consent: true,
    sessions: [
      { title: 'Bioestimulador de colágeno', daysAgo: 90, areas: ['Bochechas', 'Mandíbula'] },
      { title: 'Bioestimulador — 2ª sessão', daysAgo: 45, areas: ['Bochechas', 'Mandíbula'] },
      { title: 'Bioestimulador — 3ª sessão', daysAgo: 12, areas: ['Bochechas', 'Mandíbula'] },
    ],
    look: { skin: '#e3b08f', hair: '#8a8580', background: ['#fde68a', '#fffbeb'], longHair: false },
  },
  {
    slug: 'rafael-teixeira',
    fullName: 'Rafael Teixeira',
    gender: 'MALE',
    birthDate: '1987-01-27',
    phone: '41996654321',
    returnInDays: null,
    consent: true,
    sessions: [
      { title: 'Avaliação inicial', daysAgo: 35, areas: ['Mandíbula', 'Queixo'] },
      { title: 'Harmonização — mandíbula', daysAgo: 20, areas: ['Mandíbula', 'Queixo'] },
    ],
    look: { skin: '#b97a56', hair: '#20140c', background: ['#bae6fd', '#f0f9ff'], longHair: false },
  },
];

/** Illustrated head-and-shoulders portrait used when no real asset is available. */
function illustratedPortrait({ skin, hair, background, longHair }: DemoPatient['look']) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 400 500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${background[0]}"/><stop offset="1" stop-color="${background[1]}"/></linearGradient>
    <radialGradient id="shade" cx="0.45" cy="0.4" r="0.7"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></radialGradient>
  </defs>
  <rect width="400" height="500" fill="url(#bg)"/>
  ${longHair ? `<path d="M95 250c-10-120 40-180 105-180s118 60 105 180l10 150H85z" fill="${hair}"/>` : ''}
  <path d="M60 500c8-80 62-118 140-118s132 38 140 118z" fill="#f8fafc"/>
  <rect x="172" y="300" width="56" height="90" rx="26" fill="${skin}"/>
  <ellipse cx="200" cy="232" rx="92" ry="118" fill="${skin}"/>
  <ellipse cx="200" cy="232" rx="92" ry="118" fill="url(#shade)"/>
  <path d="M108 210c-6-82 34-122 92-122s100 40 92 122c-18-46-52-66-92-66s-74 20-92 66z" fill="${hair}"/>
  <ellipse cx="164" cy="232" rx="10" ry="6" fill="#2b1a12"/>
  <ellipse cx="236" cy="232" rx="10" ry="6" fill="#2b1a12"/>
  <path d="M148 212q16-8 32 0M220 212q16-8 32 0" stroke="${hair}" stroke-width="5" stroke-linecap="round" fill="none"/>
  <path d="M200 240q-6 30 -14 42q14 6 28 0" stroke="#00000033" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M176 306q24 16 48 0" stroke="#b5555a" stroke-width="7" stroke-linecap="round" fill="none"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer();
}

async function portraitFor(patient: DemoPatient) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const file = path.join(ASSETS_DIR, `${patient.slug}.${ext}`);
    if (existsSync(file)) {
      // Crop the asset to the app's 4:5 clinical frame.
      const buffer = await sharp(readFileSync(file))
        .resize(1200, 1500, { fit: 'cover', position: 'attention' })
        .jpeg({ quality: 94 })
        .toBuffer();
      return { buffer, real: true };
    }
  }
  return { buffer: await illustratedPortrait(patient.look), real: false };
}

async function removeExistingDemo(clinicId: string) {
  const existing = await prisma.patient.findMany({
    where: { clinicId, email: { endsWith: DEMO_DOMAIN } },
    include: { photos: true },
  });
  const freed = existing.flatMap((p) => p.photos).reduce((sum, photo) => sum + photo.sizeBytes, 0);
  for (const photo of existing.flatMap((p) => p.photos)) {
    await storage.delete(photo.storageKey);
    await storage.delete(photo.thumbnailKey);
  }
  await prisma.patient.deleteMany({ where: { id: { in: existing.map((p) => p.id) } } });
  if (freed)
    await prisma.clinic.update({ where: { id: clinicId }, data: { storageUsedBytes: { decrement: freed } } });
  return existing.length;
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed is for local development only');

  const owner = await prisma.user.findUnique({
    where: { email: 'demo@clinifotos.app' },
    include: { memberships: true },
  });
  const membership = owner?.memberships[0];
  if (!owner || !membership) throw new Error('Run `npm run db:seed` first to create the demo account');
  const clinicId = membership.clinicId;
  const ownerId = owner.id;

  const removed = await removeExistingDemo(clinicId);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let usedAssets = 0;
  let comparisons = 0;

  for (const demo of PATIENTS) {
    const patient = await prisma.patient.create({
      data: {
        clinicId,
        createdById: ownerId,
        fullName: demo.fullName,
        searchName: normalizeSearchText(demo.fullName),
        gender: demo.gender,
        birthDate: new Date(demo.birthDate),
        phone: demo.phone,
        email: `${demo.slug}${DEMO_DOMAIN}`,
        nextReturnAt: demo.returnInDays === null ? null : new Date(today.getTime() + demo.returnInDays * DAY),
      },
    });

    if (demo.consent) {
      await prisma.consent.create({
        data: {
          clinicId,
          patientId: patient.id,
          collectedById: ownerId,
          version: CURRENT_CONSENT_VERSION,
          termsText: CONSENT_TERMS,
          signedByName: demo.fullName,
          acceptedAt: new Date(today.getTime() - (demo.sessions[0]!.daysAgo + 1) * DAY),
        },
      });
    }

    const sessions: { id: string; performedAt: Date }[] = [];
    for (const session of demo.sessions) {
      const performedAt = new Date(today.getTime() - session.daysAgo * DAY);
      const created = await prisma.treatmentSession.create({
        data: {
          clinicId,
          patientId: patient.id,
          createdById: ownerId,
          title: session.title,
          performedAt,
          treatedAreas: session.areas,
          notes: session.notes ?? null,
        },
      });
      sessions.push({ id: created.id, performedAt });
    }

    async function savePhoto(buffer: Buffer, session: { id: string; performedAt: Date }) {
      const image = await processPhoto(buffer);
      const id = randomUUID();
      const prefix = `clinics/${clinicId}/patients/${patient.id}/${id}`;
      await storage.put(`${prefix}.jpg`, image.original, 'image/jpeg');
      await storage.put(`${prefix}_thumb.jpg`, image.thumbnail, 'image/jpeg');
      const sizeBytes = image.original.length + image.thumbnail.length;
      await prisma.photo.create({
        data: {
          id,
          clinicId,
          patientId: patient.id,
          sessionId: session.id,
          storageKey: `${prefix}.jpg`,
          thumbnailKey: `${prefix}_thumb.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes,
          width: image.width,
          height: image.height,
          angle: 'FRONTAL',
          capturedAt: session.performedAt,
          uploadedById: ownerId,
        },
      });
      await prisma.clinic.update({
        where: { id: clinicId },
        data: { storageUsedBytes: { increment: sizeBytes } },
      });
      return id;
    }

    const asset = await portraitFor(demo);
    if (asset.real) usedAssets += 1;
    const first = sessions[0]!;
    const last = sessions[sessions.length - 1]!;

    if (sessions.length > 1) {
      // Demo "before": same portrait, duller and flatter; "after": brighter, livelier skin.
      // Purely illustrative for the UI, these are not clinical results.
      const before = await sharp(asset.buffer)
        .modulate({ brightness: 0.95, saturation: 0.8 })
        .linear(0.92, 8)
        .jpeg({ quality: 94 })
        .toBuffer();
      const after = await sharp(asset.buffer)
        .modulate({ brightness: 1.04, saturation: 1.06 })
        .sharpen({ sigma: 0.6 })
        .jpeg({ quality: 94 })
        .toBuffer();
      const beforePhotoId = await savePhoto(before, first);
      const afterPhotoId = await savePhoto(after, last);
      await prisma.comparison.create({
        data: { clinicId, patientId: patient.id, beforePhotoId, afterPhotoId, createdById: ownerId },
      });
      comparisons += 1;
    } else {
      await savePhoto(asset.buffer, last);
    }
  }

  console.log(
    `Demo patients: removed ${removed}, created ${PATIENTS.length} (${usedAssets} portraits from demo-assets, ${PATIENTS.length - usedAssets} illustrated), ${comparisons} before/after montages.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
