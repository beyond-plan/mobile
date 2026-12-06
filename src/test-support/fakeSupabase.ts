/**
 * Test-only stand-in for the Supabase client. Every awaited query records {table, op, values, filters}
 * and resolves to the next queued response for "table.op" (op: select | insert | upsert | update | delete).
 * Storage calls are recorded with table "storage:<bucket>" and op upload | remove | list | signedUrl, queued
 * under "storage.<op>". Database function calls are recorded as table "rpc", op <name>, queued under
 * "rpc.<name>"; sign-out as table "auth", op "signOut". Unqueued calls resolve to { data: null, error: null }.
 */
export type FakeCall = { table: string; op: string; values?: unknown; filters: [string, string, unknown][] };
export type FakeResponse = { data?: unknown; error?: { code?: string; message: string } | null; count?: number };

export function fakeSupabase(queue: Record<string, FakeResponse[]>) {
  const calls: FakeCall[] = [];
  const from = (table: string) => {
    const call: FakeCall = { table, op: 'select', filters: [] };
    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: (values: unknown) => ((call.op = 'insert'), (call.values = values), builder),
      upsert: (values: unknown) => ((call.op = 'upsert'), (call.values = values), builder),
      update: (values: unknown) => ((call.op = 'update'), (call.values = values), builder),
      delete: () => ((call.op = 'delete'), builder),
      eq: (col: string, val: unknown) => (call.filters.push(['eq', col, val]), builder),
      is: (col: string, val: unknown) => (call.filters.push(['is', col, val]), builder),
      in: (col: string, val: unknown) => (call.filters.push(['in', col, val]), builder),
      not: (col: string, op: string, val: unknown) => (call.filters.push(['not', `${col} ${op}`, val]), builder),
      order: () => builder,
      single: () => builder,
      maybeSingle: () => builder,
      then: (resolve: (r: FakeResponse) => void) => {
        calls.push(call);
        const next = queue[`${table}.${call.op}`]?.shift() ?? { data: null, error: null };
        resolve({ data: null, error: null, ...next });
      },
    };
    return builder;
  };
  const storageCall = async (bucket: string, op: string, values: unknown): Promise<FakeResponse> => {
    calls.push({ table: `storage:${bucket}`, op, values, filters: [] });
    const next = queue[`storage.${op}`]?.shift() ?? { data: null, error: null };
    return { data: null, error: null, ...next };
  };
  const storage = {
    from: (bucket: string) => ({
      upload: (path: string, _body: unknown, options: unknown) => storageCall(bucket, 'upload', { path, options }),
      remove: (paths: string[]) => storageCall(bucket, 'remove', paths),
      list: (folder: string) => storageCall(bucket, 'list', folder),
      createSignedUrl: (path: string, expiresIn: number) => storageCall(bucket, 'signedUrl', { path, expiresIn }),
    }),
  };
  const rpc = async (name: string, args?: unknown): Promise<FakeResponse> => {
    calls.push({ table: 'rpc', op: name, values: args, filters: [] });
    const next = queue[`rpc.${name}`]?.shift() ?? { data: null, error: null };
    return { data: null, error: null, ...next };
  };
  const auth = {
    signOut: async (options?: unknown) => {
      calls.push({ table: 'auth', op: 'signOut', values: options, filters: [] });
      return { error: null };
    },
  };
  return { client: { from, storage, rpc, auth } as never, calls };
}
