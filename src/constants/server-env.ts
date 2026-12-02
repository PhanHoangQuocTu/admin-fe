import 'server-only';
import { z } from 'zod';

const httpOrigin = z
  .url({
    protocol: /^https?$/,
    normalize: true,
  })
  .refine((value) => value === `${new URL(value).origin}/`, 'Expected an HTTP origin without a path.');

export const serverEnv = {
  get adminApiOrigin() {
    const value = process.env.ADMIN_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000';
    return new URL(httpOrigin.parse(value)).origin;
  },
};
