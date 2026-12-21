export async function ensureTables(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, instructor TEXT,
    schedule TEXT, capacity INTEGER NOT NULL, created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY, class_id TEXT NOT NULL, student_name TEXT NOT NULL,
    phone TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS sms_log (
    id TEXT PRIMARY KEY, phone TEXT NOT NULL, message TEXT NOT NULL,
    provider TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
}

export const clean = (v) => String(v || '').replace(/[<>"'`]/g, '').trim();

// Simulated Twilio send: records the message exactly like the real API
// would accept it, without sending a real SMS.
export async function sendMockSms(db, phone, message) {
  const sms = {
    id: 'SM' + Date.now().toString(36).toUpperCase(),
    phone, message, provider: 'Twilio (Mock)', status: 'delivered',
    created_at: new Date().toISOString(),
  };
  await db.prepare('INSERT INTO sms_log (id, phone, message, provider, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(sms.id, sms.phone, sms.message, sms.provider, sms.status, sms.created_at).run();
  return sms;
}
