import { hash } from '@node-rs/argon2';
import { PrismaClient, PlanCode } from '@prisma/client';

const prisma = new PrismaClient();

const GB = 1024n * 1024n * 1024n;

const plans = [
  {
    code: PlanCode.FREE,
    name: 'Gratuito',
    storageLimitBytes: 1n * GB,
    maxPatients: 30,
    features: [],
    priceCents: 0,
  },
  {
    code: PlanCode.ESSENTIAL,
    name: 'Essencial',
    storageLimitBytes: 20n * GB,
    maxPatients: null,
    features: ['export_logo'],
    priceCents: 4990,
  },
  {
    code: PlanCode.PRO,
    name: 'Pro',
    storageLimitBytes: 100n * GB,
    maxPatients: null,
    features: ['export_logo', 'face_analysis', 'web_panel', 'team'],
    priceCents: 9990,
  },
];

async function main() {
  for (const plan of plans) {
    await prisma.plan.upsert({ where: { code: plan.code }, update: plan, create: plan });
  }

  // Demo account for local development only.
  if (process.env.NODE_ENV !== 'production') {
    const email = 'demo@clinifotos.app';
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      const pro = await prisma.plan.findUniqueOrThrow({ where: { code: PlanCode.PRO } });
      await prisma.user.create({
        data: {
          name: 'Cristina Demo',
          email,
          passwordHash: await hash('demo12345'),
          onboardingCompletedAt: new Date(),
          memberships: {
            create: {
              role: 'OWNER',
              clinic: {
                create: {
                  name: 'Clínica Demo',
                  planId: pro.id,
                  categories: {
                    create: [
                      { name: 'Toxina botulínica', color: '#4e2bcd' },
                      { name: 'Preenchimento', color: '#905bf4' },
                      { name: 'Bioestimulador', color: '#0f022d' },
                    ],
                  },
                },
              },
            },
          },
        },
      });
      console.log(`Demo user created: ${email} / demo12345`);
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
