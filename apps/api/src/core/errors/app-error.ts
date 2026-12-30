export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, 'BAD_REQUEST', message, details);
export const unauthorized = (message = 'Não autenticado') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'Acesso negado') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (entity = 'Recurso') => new AppError(404, 'NOT_FOUND', `${entity} não encontrado`);
export const conflict = (message: string) => new AppError(409, 'CONFLICT', message);
export const quotaExceeded = (message: string) => new AppError(402, 'QUOTA_EXCEEDED', message);
