import { z } from 'zod';

export const validationCheckSchema = z
  .array(
    z.object({
      type: z.string(),
      message: z.string(),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
  )
  .nullable();

export const validateOnSchema = z.enum(['change', 'blur', 'submit']).nullable();
