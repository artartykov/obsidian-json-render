import { builtInValidationFunctions } from '@json-render/core';
import { z } from 'zod';

export const checkNameSchema = z.enum(Object.keys(builtInValidationFunctions));

export const validationCheckSchema = z
  .array(
    z.object({
      type: checkNameSchema,
      message: z.string(),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
  )
  .nullable();

export const validateOnSchema = z.enum(['change', 'blur', 'submit']).nullable();
