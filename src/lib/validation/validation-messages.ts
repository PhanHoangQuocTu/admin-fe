import type { ZodError } from 'zod';

export const validationMessageKeys = {
  REQUIRED_FIELD: 'required',
  INVALID_EMAIL: 'email',
  INVALID_TYPE: 'invalid',
  INVALID_VALUE: 'invalid',
  INVALID_CHARACTERS: 'characters',
  VALUE_TOO_SHORT: 'tooShort',
  VALUE_TOO_LONG: 'tooLong',
  PASSWORD_CONFIRMATION_MISMATCH: 'passwordMismatch',
  PASSWORD_INCORRECT: 'passwordIncorrect',
  PASSWORD_UNCHANGED: 'passwordUnchanged',
  PASSWORD_TOO_SHORT: 'tooShort',
  PASSWORD_TOO_LONG: 'tooLong',
  PASSWORD_COMMON: 'passwordCommon',
  PASSWORD_LOW_VARIETY: 'passwordVariety',
  PASSWORD_PERSONAL: 'passwordPersonal',
} as const;

export function validationFailure(error: ZodError) {
  return {
    code: 'VALIDATION_FAILED',
    message: 'Check the information entered.',
    errors: error.issues.map((issue) => ({
      field: issue.path.join('.'),
      code: Object.hasOwn(validationMessageKeys, issue.message) ? issue.message : 'INVALID_VALUE',
    })),
  };
}
