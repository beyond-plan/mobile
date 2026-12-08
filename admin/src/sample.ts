// DEFAULT_MATRIX matches admin.role_permissions in the database.
// All sample data and the prototype's permission model. Nothing here is real or comes from a server.
// Figures shared between screens live here so that two screens can never disagree.

export type Page = 'Home' | 'Support' | 'Users' | 'Analytics' | 'Finance' | 'Controls' | 'Team & access' | 'Audit log';
export type Role = 'Owner' | 'Admin' | 'Support' | 'Finance' | 'Viewer';
export const ROLES: Role[] = ['Owner', 'Admin', 'Support', 'Finance', 'Viewer'];

export const CAPABILITIES = {
  health: 'See product health',
  reports: 'Read problem reports',
  reply: 'Reply to reports',
  accounts: 'See masked account status',
  reveal: 'Reveal an account email',
  manage: 'Sign out, pause, suspend or delete accounts',
  export: 'Export account data',
  costs: 'See costs and limits',
  controls: 'Change product controls',
  staff: 'Manage staff and permissions',
  audit: 'Read the audit log',
} as const;
export type Capability = keyof typeof CAPABILITIES;
export type Matrix = Record<Role, Capability[]>;

export const DEFAULT_MATRIX: Matrix = {
  Owner: Object.keys(CAPABILITIES) as Capability[],
  Admin: ['health', 'reports', 'reply', 'accounts', 'reveal', 'manage', 'costs', 'controls', 'audit'],
  Support: ['reports', 'reply', 'accounts', 'reveal'],
  Finance: ['health', 'costs'],
  Viewer: ['health'],
};

export const PAGE_NEEDS: Record<Page, Capability | null> = {
  Home: null,
  Support: 'reports',
  Users: 'accounts',
  Analytics: 'health',
  Finance: 'costs',
  Controls: 'controls',
  'Team & access': 'staff',
  'Audit log': 'audit',
};

export const PRODUCT = {
  weeklySharedTrips: 287,
  weeklyChange: '+8% vs prior week',
  inviteJoined: 64,
  weeks: [172, 190, 184, 205, 218, 211, 232, 247, 241, 252, 266, 287],
  funnel: [
    ['Trip created', 640, 100],
    ['Invite sent', 461, 72],
    ['Joined', 295, 64],
    ['First shared activity', 230, 78],
    ['Settled', 212, 92],
  ] as [string, number, number][],
};

export const RESOURCES = [
  { name: 'Database', used: '0.31 GB', limit: '0.5 GB', pct: 62, eta: '~11 weeks', unit: 'storage', tone: 'good' as const },
  { name: 'File storage', used: '0.72 GB', limit: '1 GB', pct: 72, eta: '~6 weeks', unit: 'storage', tone: 'warn' as const },
  { name: 'Monthly active users', used: '1,240', limit: '50,000', pct: 2, eta: 'Not near limit', unit: 'accounts', tone: 'good' as const },
  { name: 'Egress', used: '1.8 GB', limit: '5 GB', pct: 36, eta: '~15 weeks', unit: 'transfer', tone: 'good' as const },
];
export const STORAGE = RESOURCES[1];

export type Cluster = {
  id: string; title: string; category: string; versions: string; devices: string; count: number; age: string;
  status: 'Open' | 'Investigating' | 'Resolved'; error: string; firstSeen: string; next: string; replied: boolean;
};
export const CLUSTERS: Cluster[] = [
  { id: 'SUP-218', title: 'Invite link returns to sign-in', category: 'INVITES', versions: '2.4.0 · 2.4.1', devices: 'Android 14 · Android 15', count: 9, age: '34m ago', status: 'Open', error: 'AUTH_CALLBACK_MISSING', firstSeen: 'Yesterday 18:10', next: 'Check the sign-in return address, or pause new invites until fixed.', replied: false },
  { id: 'SUP-214', title: 'Expense total takes too long to refresh', category: 'EXPENSES', versions: '2.4.1', devices: 'Android 14', count: 3, age: '2h ago', status: 'Investigating', error: 'SYNC_TIMEOUT', firstSeen: '6 Dec', next: 'Compare request times before and after 2.4.1.', replied: false },
  { id: 'SUP-209', title: 'Document upload interrupted on weak network', category: 'UPLOADS', versions: '2.3.9 · 2.4.0', devices: 'Android 13–15', count: 2, age: 'Yesterday', status: 'Resolved', error: 'UPLOAD_RETRY_EXHAUSTED', firstSeen: '3 Dec', next: 'No action. Reopen if it returns.', replied: true },
];

export type Account = { id: string; name: string; email: string; fullEmail: string; state: string; joined: string };
export const ACCOUNTS: Account[] = [
  { id: 'u-1048', name: 'Sample account A', email: 'a•••••@example.com', fullEmail: 'account.a@example.com', state: 'Active', joined: 'Today' },
  { id: 'u-1047', name: 'Sample account B', email: 'b•••••@example.com', fullEmail: 'account.b@example.com', state: 'Active', joined: 'Yesterday' },
  { id: 'u-1042', name: 'Sample account C', email: 'c•••••@example.com', fullEmail: 'account.c@example.com', state: 'Invites paused', joined: '3 Dec' },
];

export type Member = { name: string; email: string; role: Role; twofa: boolean };
export const MEMBERS: Member[] = [
  { name: 'Sam Patel', email: 's•••@example.com', role: 'Owner', twofa: true },
  { name: 'Mira Chen', email: 'm•••@example.com', role: 'Admin', twofa: true },
  { name: 'Alex Rivera', email: 'a•••@example.com', role: 'Support', twofa: false },
];

export type Flag = { name: string; desc: string; enabled: boolean; temporary: boolean };
export const FLAGS: Flag[] = [
  { name: 'Group polls', desc: 'Let trip groups choose dates and activities together.', enabled: true, temporary: false },
  { name: 'Offline document access', desc: 'Keep selected documents available without network.', enabled: true, temporary: false },
  { name: 'New invite flow', desc: 'Simplified invite acceptance for new members.', enabled: false, temporary: false },
];

export type Guidance = { title: string; region: string; last: string; state: 'Current' | 'Review due'; body: string };
export const CONTENT: Guidance[] = [
  { title: 'Emergency numbers', region: 'Global', last: 'Checked 2 days ago', state: 'Current', body: 'Local emergency call instructions and official help links.' },
  { title: 'Schengen visa guidance', region: 'Europe', last: 'Checked 43 days ago', state: 'Review due', body: 'Official entry guidance and links maintained by the Tomo team.' },
  { title: 'Help: settle a group expense', region: 'Global', last: 'Checked 9 days ago', state: 'Current', body: 'Steps for reviewing shared balances and completing settlement.' },
];

export type AuditRow = { time: string; actor: string; action: string; reason: string; before: string; after: string };
export const AUDIT: AuditRow[] = [
  { time: '09:42', actor: 'Sam Patel', action: 'Updated provider usage alert', reason: 'Limit moved to 80% warning threshold', before: '90%', after: '80%' },
  { time: 'Yesterday', actor: 'Mira Chen', action: 'Published emergency numbers', reason: 'Scheduled quarterly content review', before: 'Draft', after: 'Published' },
];
