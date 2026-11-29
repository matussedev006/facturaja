import dotenv from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, env } from 'prisma/config';

const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));

dotenv.config({ path: resolve(repositoryRoot, 'apps/api/.env') });

export default defineConfig({
  schema: 'apps/api/prisma/schema.prisma',
  datasource: {
    url: env('DATABASE_URL'),
  },
});
