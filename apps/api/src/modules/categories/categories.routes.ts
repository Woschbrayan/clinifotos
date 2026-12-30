import { idParamsSchema, upsertCategorySchema, type CategoryDto } from '@clinifotos/shared';
import type { FastifyInstance } from 'fastify';
import { prisma } from '../../core/db/prisma.js';
import { notFound } from '../../core/errors/app-error.js';
import { parse } from '../../core/http/validate.js';

const select = { id: true, name: true, color: true } as const;

/** Small CRUD module: simple enough that a separate service layer would only add indirection. */
export async function categoriesRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  app.get('/', async (request): Promise<CategoryDto[]> =>
    prisma.category.findMany({
      where: { clinicId: request.auth.clinicId },
      select,
      orderBy: { name: 'asc' },
    }),
  );

  app.post('/', async (request, reply) => {
    const input = parse(upsertCategorySchema, request.body);
    const category = await prisma.category.create({
      data: { ...input, clinicId: request.auth.clinicId },
      select,
    });
    return reply.status(201).send(category);
  });

  app.put('/:id', async (request) => {
    const { id } = parse(idParamsSchema, request.params);
    const input = parse(upsertCategorySchema, request.body);
    const { count } = await prisma.category.updateMany({
      where: { id, clinicId: request.auth.clinicId },
      data: input,
    });
    if (count === 0) throw notFound('Categoria');
    return prisma.category.findUniqueOrThrow({ where: { id }, select });
  });

  app.delete('/:id', async (request, reply) => {
    const { id } = parse(idParamsSchema, request.params);
    const { count } = await prisma.category.deleteMany({ where: { id, clinicId: request.auth.clinicId } });
    if (count === 0) throw notFound('Categoria');
    return reply.status(204).send();
  });
}
