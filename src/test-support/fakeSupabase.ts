/**
 * Test-only stand-in for the Supabase client. Every awaited query records {table, op, values, filters}
 * and resolves to the next queued response for "table.op" (op: select | insert | update | delete).
 * Unqueued queries resolve to { data: null, error: null }.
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
      update: (values: unknown) => ((call.op = 'update'), (call.values = values), builder),
      delete: () => ((call.op = 'delete'), builder),
      eq: (col: string, val: unknown) => (call.filters.push(['eq', col, val]), builder),
      is: (col: string, val: unknown) => (call.filters.push(['is', col, val]), builder),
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
  return { client: { from } as never, calls };
}
