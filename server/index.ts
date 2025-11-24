import { handleSyncRequest, makeDurableObject, matchSyncRequest } from '@livestore/sync-cf/cf-worker';

import type { CfTypes } from '@livestore/sync-cf/cf-worker';

export class SyncBackendDO extends makeDurableObject({
  onPush: async (message, { storeId }) => {
    // Log reduced info to avoid console spam
    console.log(`Push to store ${storeId}: ${message.batch.length} operations`);

    // Check payload size and warn if too large
    const messageSize = JSON.stringify(message).length;
    console.log(
      'messageSize:',
      (messageSize / 1024 / 1024).toFixed(2),
      'MB',
      ((messageSize / (1024 * 1024)) * 100).toFixed(2),
      '% of 1MB limit ',
    );
  },
  onPull: async (_message, { storeId }) => {
    console.log(`Pull from store ${storeId}`);
  },
  onPullRes: async (asd) => {
    function processArgs(args: any): any {
      return Object.fromEntries(
        Object.entries(args).map(([key, value]) => {
          if (Array.isArray(value)) {
            return [key, `Array(${value.length})`];
          } else if (typeof value === 'object' && value !== null) {
            return [key, 'Object'];
          } else {
            return [key, value];
          }
        }),
      );
    }

    console.log(
      `PullRes from store`,
      asd.batch.map((op) => ({ event: op.eventEncoded, args: processArgs(op.eventEncoded.args) })),
    );
  },
  enabledTransports: new Set(['ws']), // Disable DO RPC
  // otel: {
  //   baseUrl: 'https://otel.example.com',
  //   serviceName: 'livestore-sync',
  // },
}) {}

// export default makeWorker<Env>({
//   syncBackendBinding: 'SYNC_BACKEND_DO',
//   validatePayload: (payload, { storeId }) => {
//     console.log(`[Worker] Validating payload for store: ${storeId}`);

//     // Check payload size to prevent memory issues
//     const payloadSize = JSON.stringify(payload).length;
//     if (payloadSize > 500_000) {
//       // 500KB limit
//       throw new Error(`Payload too large: ${payloadSize} bytes. Max allowed: 500KB`);
//     }

//     // Validate payload structure
//     if (typeof payload !== 'object' || payload === null) {
//       throw new Error('Invalid payload format');
//     }
//   },
//   // enableCORS: true,
// });

export default {
  async fetch(request: CfTypes.Request, _env: Env, ctx: CfTypes.ExecutionContext) {
    const searchParams = matchSyncRequest(request);
    if (searchParams !== undefined) {
      return handleSyncRequest({
        request,
        searchParams,
        ctx,
        syncBackendBinding: 'SYNC_BACKEND_DO',
        // syncPayloadSchema: Schema.Struct({
        //   clientInfo: Schema.Struct({
        //     appName: Schema.String,
        //     appVersion: Schema.String,
        //   }),
        // }),
        validatePayload: (payload, { storeId }) => {
          console.log(`[Worker] Validating payload for store: ${storeId}`);

          // Check payload size to prevent memory issues
          // const payloadSize = JSON.stringify(payload).length;
          // if (payloadSize > 500_000) {
          //   // 500KB limit
          //   throw new Error(`Payload too large: ${payloadSize} bytes. Max allowed: 500KB`);
          // }

          console.log('Payload:', payload);

          // Validate payload structure
          // if (typeof payload !== 'object' || payload === null) {
          //   throw new Error('Invalid payload format');
          // }
        },
      });
    }

    return new Response('Not Found', { status: 404 });
  },
};
