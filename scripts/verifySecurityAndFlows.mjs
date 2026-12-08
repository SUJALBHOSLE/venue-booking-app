/**
 * Automated Zero-Tolerance Security, Data-Leak & Workflow Verification Suite
 * Runs cleanly under pure Node ESM in local dev and GitHub Actions CI/CD.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PQC_STANDARDS,
  getServerQuantumKeys,
  quantumSignRecord,
  quantumVerifyRecord,
  quantumEncryptPayload,
  quantumDecryptPayload,
  createBookingQuantumSeal
} from '../lib/quantumCrypto.js';

import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  checkUserAllowlistStatus,
  checkServerRateLimit,
  recordServerFailedAttempt,
  clearServerRateLimit
} from '../lib/serverAuth.js';

import {
  normalizeBookingRecord,
  buildSupabaseBookingInsert,
  sanitizeBookingForPublicCalendar
} from '../lib/bookingHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir, exts = ['.js', '.jsx', '.ts', '.tsx']) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some(ext => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

console.log('1) Running static data-leak, hardcoded-secret & forbidden-pattern scan...');
const sourceFiles = [
  ...walkFiles(path.join(ROOT, 'app')),
  ...walkFiles(path.join(ROOT, 'lib')),
  ...walkFiles(path.join(ROOT, 'components')),
  ...walkFiles(path.join(ROOT, 'utils'))
];

const FORBIDDEN_PATTERNS = [
  { name: 'Hardcoded BITS reference', regex: /\bBITS\b/ },
  { name: 'Hardcoded G-vertex reference', regex: /G-vertex/i },
  { name: 'Mock Supabase URL literal', regex: /mock\.supabase\.co(?!')/ },
  { name: 'Hardcoded Admin password literal', regex: /Admin@123|admin123|test123/ },
  { name: 'Hardcoded dummy placeholder', regex: /Dr\. Faculty Name/ },
  { name: 'Dangerous eval()', regex: /\beval\s*\(/ }
];

const scanViolations = [];
for (const file of sourceFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const rule of FORBIDDEN_PATTERNS) {
    if (file.endsWith('serverAuth.js') && rule.name === 'Mock Supabase URL literal') continue; // explicitly rejects mock URLs
    if (rule.regex.test(content)) {
      scanViolations.push(`${path.relative(ROOT, file)} matched [${rule.name}]`);
    }
  }
}
assert.equal(scanViolations.length, 0, `Static leak scan failed:\n${scanViolations.join('\n')}`);
console.log(`   PASS: Scanned ${sourceFiles.length} source files cleanly.`);

console.log('2) Verifying Post-Quantum Cryptography (FIPS 203 ML-KEM-768 + FIPS 204 ML-DSA-65 + AES-256-GCM)...');
const keys = getServerQuantumKeys();
assert.equal(keys.kem.publicKey.length, 1184, 'ML-KEM-768 public key must be 1184 bytes');
assert.equal(keys.dsa.publicKey.length, 1952, 'ML-DSA-65 public key must be 1952 bytes');
assert.match(PQC_STANDARDS.kem, /ML-KEM-768/);
assert.match(PQC_STANDARDS.signature, /ML-DSA-65/);

const samplePayload = { bookingId: 42, venue: 'Auditorium', status: 'pending', requester: 'faculty@vsit.edu.in' };
const seal = quantumSignRecord(samplePayload);
assert.equal(quantumVerifyRecord(samplePayload, seal), true, 'Valid ML-DSA-65 signature must verify');
assert.equal(
  quantumVerifyRecord({ ...samplePayload, status: 'approved' }, seal),
  false,
  'Zero-tolerance: tampered payload must fail ML-DSA-65 verification'
);

const secretEnvelope = quantumEncryptPayload({ coordinatorEmail: 'faculty@vsit.edu.in', notes: 'Confidential stage plan' });
const decrypted = quantumDecryptPayload(secretEnvelope);
assert.equal(decrypted.coordinatorEmail, 'faculty@vsit.edu.in');
assert.equal(decrypted.notes, 'Confidential stage plan');

const bookingSeal = createBookingQuantumSeal({
  event_name: 'National Quantum Computing Symposium',
  user_email: 'coordinator@vsit.edu.in',
  coordinator: 'Coordinator',
  institute: 'VSIT',
  venue: 'Auditorium',
  start_time: '2026-12-20T09:00:00.000Z',
  end_time: '2026-12-20T12:00:00.000Z',
  status: 'pending'
});
assert.ok(bookingSeal.pqcSeal.signature.length > 100);
assert.ok(bookingSeal.pqcEnvelope.ciphertext.length > 10);
console.log('   PASS: FIPS 203/204 + AES-256-GCM encryption, sealing & tamper rejection verified.');

console.log('3) Verifying scrypt Auth, PQC Session Cookies, Rate Limiting & V-Office Allowlist Guard...');
const hashed = hashPassword('Portal$ecure2026');
assert.equal(verifyPassword('Portal$ecure2026', hashed), true);
assert.equal(verifyPassword('WrongPass', hashed), false);

const token = signSessionToken({ email: 'faculty@vsit.edu.in', username: 'faculty', role: 'faculty' });
assert.equal(token.split('.').length, 3, 'Session token must carry 3 parts (payload.hmac.pqc_dsa)');
const decoded = verifySessionToken(token);
assert.equal(decoded.email, 'faculty@vsit.edu.in');

// Tamper session payload
const [tPayload, tHmac, tPqc] = token.split('.');
const tamperedPayload = Buffer.from(JSON.stringify({ ...decoded, role: 'admin' })).toString('base64url');
assert.equal(verifySessionToken(`${tamperedPayload}.${tHmac}.${tPqc}`), null, 'Tampered session token must be rejected');

// Rate limiter check
const rlKey = 'test:user@vsit.edu.in';
clearServerRateLimit(rlKey);
for (let i = 0; i < 5; i++) recordServerFailedAttempt(rlKey);
assert.equal(checkServerRateLimit(rlKey).isLocked, true, 'Rate limiter must lock after 5 failed attempts');
clearServerRateLimit(rlKey);

// V-Office Strict Allowlist guard
const unlistedCheck = await checkUserAllowlistStatus(null, 'intruder@vsit.edu.in', { clientStrictFlag: true });
assert.equal(unlistedCheck.allowed, false, 'Unlisted user must be blocked in strict V-Office allowlist mode');
const suspendedCheck = await checkUserAllowlistStatus(null, 'suspended@vsit.edu.in', {
  clientAllowlistEntry: { email: 'suspended@vsit.edu.in', status: 'suspended', role: 'faculty' },
  clientStrictFlag: true
});
assert.equal(suspendedCheck.allowed, false, 'Suspended allowlist user must be blocked');
const activeCheck = await checkUserAllowlistStatus(null, 'authorized@vsit.edu.in', {
  clientAllowlistEntry: { email: 'authorized@vsit.edu.in', status: 'active', role: 'faculty' },
  clientStrictFlag: true
});
assert.equal(activeCheck.allowed, true);
console.log('   PASS: Auth hardening, PQC cookies, rate limiter & V-Office allowlist guard verified.');

console.log('4) Verifying Clean Data Access Sanitization & Booking Payload Normalization...');
const rawBooking = normalizeBookingRecord({
  id: 101,
  user_email: 'owner@vsit.edu.in',
  event_name: 'Annual Tech Fest',
  institute: 'VSIT',
  coordinator: 'Faculty Lead',
  venue: 'Auditorium',
  start_time: '2026-12-22T04:00:00.000Z',
  end_time: '2026-12-22T08:00:00.000Z',
  attendees: '200 Students',
  status: 'pending',
  signature_url: 'data:image/png;base64,SENSITIVE_SIG',
  budget_doc_url: 'data:application/pdf;base64,SENSITIVE_BUDGET',
  _pqc_seal: bookingSeal.pqcSeal
});

const publicView = sanitizeBookingForPublicCalendar(rawBooking, 'other@vsit.edu.in', 'faculty');
assert.equal(publicView.user_email, undefined, 'Non-owner public calendar view must strip user_email');
assert.equal(publicView.signature_url, undefined, 'Non-owner public calendar view must strip signature_url');
assert.equal(publicView.budget_doc_url, undefined, 'Non-owner public calendar view must strip budget_doc_url');
assert.equal(publicView._sanitized, true);

const ownerView = sanitizeBookingForPublicCalendar(rawBooking, 'owner@vsit.edu.in', 'faculty');
assert.equal(ownerView.user_email, 'owner@vsit.edu.in', 'Owner must retain full access to own booking');

const insertRow = buildSupabaseBookingInsert(rawBooking, null);
assert.equal(insertRow.id, undefined, 'Generated identity column must never send client id on insert');
assert.equal(insertRow.user_id, undefined, 'Non-UUID user_id must be omitted safely on insert');
assert.ok(insertRow.items._meta._pqc_seal, 'Quantum seal must persist inside items._meta');
console.log('   PASS: PII sanitization, owner scoping & Supabase schema alignment verified.');

console.log('\nALL SECURITY, CRYPTOGRAPHY & DATA-FLOW VERIFICATION CHECKS PASSED!');
