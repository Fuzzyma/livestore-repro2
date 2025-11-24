/**
 * LiveStore Worker - Minimal for ImportBoard Reproduction
 */

import { makeWorker } from '@livestore/adapter-web/worker';
import { schema } from './schema';
import { makeWsSync } from '@livestore/sync-cf/client';

makeWorker({
  schema,
  sync: {
    backend: makeWsSync({
      url: `${globalThis.location.origin}/sync`,
    }),
    initialSyncOptions: { _tag: 'Blocking', timeout: 5000 },
  },
});
