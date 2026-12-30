import { z } from 'zod';

export const CURRENT_CONSENT_VERSION = '2026-10';

export const CONSENT_TERMS = `Autorizo a clínica a registrar, armazenar e utilizar imagens do meu rosto e/ou corpo
exclusivamente para fins de documentação clínica, acompanhamento da evolução do tratamento e
composição do meu prontuário, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
As imagens são armazenadas de forma criptografada e não serão divulgadas sem nova autorização expressa.
Posso revogar este consentimento a qualquer momento.`;

export const createConsentSchema = z.object({
  version: z.string().default(CURRENT_CONSENT_VERSION),
  /** Allows use of images in marketing (Instagram, WhatsApp, site). Separate opt-in. */
  allowMarketingUse: z.boolean().default(false),
  signedByName: z.string().trim().min(2, 'Informe o nome de quem assina').max(160),
});
export type CreateConsentInput = z.input<typeof createConsentSchema>;

export interface ConsentDto {
  id: string;
  version: string;
  allowMarketingUse: boolean;
  signedByName: string;
  acceptedAt: string;
  revokedAt: string | null;
  collectedBy: { id: string; name: string };
}
