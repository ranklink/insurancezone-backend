import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function createPostgresConnectionOptions(databaseUrl: string, caCertificatePath?: string) {
  if (!caCertificatePath?.trim()) {
    return { url: databaseUrl, extra: { options: '-c search_path=renewdesk_api,public' } };
  }

  const url = new URL(databaseUrl);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('sslrootcert');

  return {
    url: url.toString(),
    ssl: {
      ca: readFileSync(resolve(process.cwd(), caCertificatePath), 'utf8'),
      rejectUnauthorized: true as const,
    },
    extra: { options: '-c search_path=renewdesk_api,public' },
  };
}
