// Single source of truth for statuses, colors and field definitions.
export const ACCOUNT_STATUSES = [
  { value: 'active', label: 'Active', color: '#1f9d55' },
  { value: 'new', label: 'New', color: '#2563eb' },
  { value: 'prospect', label: 'Prospect', color: '#ea7a10' },
  { value: 'inactive', label: 'Inactive', color: '#dc2626' },
  { value: 'high_potential', label: 'High-Potential', color: '#7c3aed' },
];
export const PROSPECT_COLOR = '#ea7a10';
export const statusMeta = (v) =>
  ACCOUNT_STATUSES.find((s) => s.value === v) || { value: v, label: v || 'Unknown', color: '#6b7280' };

export const CATEGORIES = ['Pilates', 'Yoga', 'Barre', 'Fitness', 'Cycling', 'Dance', 'Boutique', 'Wellness', 'Other'];

export const OUTREACH_STATUSES = [
  { value: 'not_contacted', label: 'Not contacted' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'in_conversation', label: 'In conversation' },
  { value: 'meeting_scheduled', label: 'Meeting scheduled' },
  { value: 'line_sheet_sent', label: 'Line sheet sent' },
  { value: 'not_interested', label: 'Not interested' },
  { value: 'converted', label: 'Converted' },
];
export const outreachLabel = (v) => OUTREACH_STATUSES.find((s) => s.value === v)?.label || v || '';

export const ACTIVITY_TYPES = [
  { value: 'email', label: 'Email' },
  { value: 'call', label: 'Phone call' },
  { value: 'zoom', label: 'Zoom meeting' },
  { value: 'visit', label: 'Studio visit' },
  { value: 'line_sheet', label: 'Line sheet shared' },
  { value: 'feedback', label: 'Customer feedback' },
  { value: 'note', label: 'General note' },
];
export const activityLabel = (v) => ACTIVITY_TYPES.find((s) => s.value === v)?.label || v;

// Account fields that can be imported. `key` is the DB column.
export const ACCOUNT_IMPORT_FIELDS = [
  { key: 'account_number', label: 'Account number', required: true, aliases: ['account #', 'acct', 'acct #', 'account no', 'customer number', 'customer #', 'customer id', 'account id', 'acct no', 'account'] },
  { key: 'studio_name', label: 'Studio name', aliases: ['name', 'account name', 'customer name', 'business name', 'store name', 'studio', 'customer', 'company'] },
  { key: 'status', label: 'Account status', aliases: ['status', 'account status'] },
  { key: 'category', label: 'Category', aliases: ['category', 'type', 'account type', 'studio type', 'segment'] },
  { key: 'website', label: 'Website', aliases: ['website', 'url', 'web', 'site'] },
  { key: 'instagram', label: 'Instagram', aliases: ['instagram', 'ig', 'instagram handle'] },
  { key: 'buyer_name', label: 'Buyer name', aliases: ['buyer', 'buyer name', 'contact', 'contact name', 'owner'] },
  { key: 'buyer_email', label: 'Buyer email', aliases: ['email', 'buyer email', 'contact email', 'e-mail'] },
  { key: 'phone', label: 'Phone', aliases: ['phone', 'phone number', 'telephone', 'tel', 'buyer phone'] },
  { key: 'street', label: 'Street address', aliases: ['address', 'street', 'street address', 'address 1', 'address1', 'address line 1', 'ship to address'] },
  { key: 'city', label: 'City', aliases: ['city', 'ship to city', 'town'] },
  { key: 'state', label: 'State', aliases: ['state', 'st', 'province', 'region', 'ship to state'] },
  { key: 'zip', label: 'ZIP code', aliases: ['zip', 'zip code', 'zipcode', 'postal code', 'postcode', 'postal'] },
  { key: 'country', label: 'Country', aliases: ['country'] },
  { key: 'latitude', label: 'Latitude', aliases: ['latitude', 'lat'] },
  { key: 'longitude', label: 'Longitude', aliases: ['longitude', 'lng', 'lon', 'long'] },
  { key: 'opened_on', label: 'Account opening date', aliases: ['open date', 'opened', 'opening date', 'date opened', 'account open date', 'start date'] },
  { key: 'territory', label: 'Territory', aliases: ['territory', 'region', 'sales territory'] },
  { key: 'last_order_date', label: 'Last order date', aliases: ['last order', 'last order date', 'last ordered'] },
  { key: 'last_contact_date', label: 'Last contact date', aliases: ['last contact', 'last contact date', 'last contacted'] },
  { key: 'notes', label: 'General notes', aliases: ['notes', 'note', 'comments'] },
];

export const DATE_FIELDS = ['opened_on', 'last_order_date', 'last_contact_date'];
export const ADDRESS_FIELDS = ['street', 'city', 'state', 'zip', 'country'];

// Import types: Phase 2 adds { key: 'orders', ... } with its own fields and RPC.
export const IMPORT_TYPES = [
  { key: 'accounts', label: 'Account report', fields: ACCOUNT_IMPORT_FIELDS, matchKey: 'account_number', enabled: true },
  { key: 'orders', label: 'Order history report (Phase 2)', fields: [], matchKey: 'account_number', enabled: false },
];

// My Week task types: soft chip colors (bg, ink).
export const TASK_TYPES = [
  { value: 'visit', label: 'Studio visit', bg: '#f6dbe3', ink: '#8a2846' },
  { value: 'call', label: 'Call', bg: '#dbe7f6', ink: '#1e4f8a' },
  { value: 'zoom', label: 'Zoom', bg: '#d9efed', ink: '#16615a' },
  { value: 'email', label: 'Email', bg: '#e4e2f7', ink: '#4a3d99' },
  { value: 'follow_up', label: 'Follow-up', bg: '#fde6cf', ink: '#9a4d08' },
  { value: 'line_sheet', label: 'Line sheet', bg: '#f7efc4', ink: '#7a6208' },
  { value: 'admin', label: 'Admin', bg: '#ecebe6', ink: '#4b4a44' },
  { value: 'personal', label: 'Personal', bg: '#dff1e2', ink: '#24683a' },
  { value: 'todo', label: 'To-do', bg: '#ecebe6', ink: '#3a3f47' },
];
export const taskType = (v) => TASK_TYPES.find((t) => t.value === v) || TASK_TYPES[TASK_TYPES.length - 1];
