import type { FastifyRequest } from 'fastify';
import { badRequest } from '../errors/app-error.js';

export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  filename: string;
  fields: Record<string, string>;
}

/** Reads a single-file multipart request, collecting the plain text fields sent alongside it. */
export async function readSingleFile(
  request: FastifyRequest,
  options: { acceptedMimeTypes: readonly string[]; maxBytes: number },
): Promise<UploadedFile> {
  if (!request.isMultipart()) throw badRequest('Envie o arquivo como multipart/form-data');

  const fields: Record<string, string> = {};
  let file: Omit<UploadedFile, 'fields'> | undefined;

  for await (const part of request.parts({ limits: { fileSize: options.maxBytes, files: 1 } })) {
    if (part.type === 'file') {
      if (!options.acceptedMimeTypes.includes(part.mimetype)) {
        throw badRequest(`Formato não suportado: ${part.mimetype}`);
      }
      const buffer = await part.toBuffer();
      if (part.file.truncated) throw badRequest('Arquivo excede o tamanho máximo');
      file = { buffer, mimetype: part.mimetype, filename: part.filename };
    } else if (typeof part.value === 'string') {
      fields[part.fieldname] = part.value;
    }
  }

  if (!file) throw badRequest('Nenhum arquivo enviado');
  return { ...file, fields };
}
