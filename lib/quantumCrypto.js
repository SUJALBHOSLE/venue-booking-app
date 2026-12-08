import crypto from 'crypto';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

export const PQC_STANDARDS = {
  kem: 'NIST FIPS 203 (ML-KEM-768)',
  signature: 'NIST FIPS 204 (ML-DSA-65)',
  symmetric: 'AES-256-GCM (256-bit)',
  kdf: 'HKDF-SHA-512',
  suiteId: 'VDT-PQC-HYBRID-V1'
};

/**
 * Derives a deterministic seed buffer on the server from runtime environment config.
 */
function getServerMasterSeed() {
  const envSeed =
    process.env.QUANTUM_MASTER_SEED ||
    process.env.AUTH_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'vdt-pqc-runtime-ephemeral';
  return crypto.createHash('sha512').update(`VDT-PQC-ROOT:${envSeed}`).digest();
}

let cachedServerKeys = null;

/**
 * Returns server-side ML-KEM-768 and ML-DSA-65 keypairs.
 */
export function getServerQuantumKeys() {
  if (cachedServerKeys) return cachedServerKeys;
  const root = getServerMasterSeed();
  const kemSeed = crypto.createHash('sha512').update(Buffer.concat([root, Buffer.from(':KEM-768')])).digest();
  const dsaSeed = crypto.createHash('sha256').update(Buffer.concat([root, Buffer.from(':DSA-65')])).digest();

  const kem = ml_kem768.keygen(new Uint8Array(kemSeed));
  const dsa = ml_dsa65.keygen(new Uint8Array(dsaSeed));

  const kemFingerprint = crypto.createHash('sha256').update(kem.publicKey).digest('hex').slice(0, 16);
  const dsaFingerprint = crypto.createHash('sha256').update(dsa.publicKey).digest('hex').slice(0, 16);

  cachedServerKeys = {
    kem,
    dsa,
    fingerprints: {
      kem: kemFingerprint,
      dsa: dsaFingerprint
    }
  };
  return cachedServerKeys;
}

/**
 * Generates an independent random Post-Quantum Hybrid keypair (ML-KEM-768 + ML-DSA-65).
 */
export function generateQuantumKeyPair() {
  const kem = ml_kem768.keygen();
  const dsa = ml_dsa65.keygen();
  return { kem, dsa };
}

function deriveAes256Key(sharedSecret, salt) {
  const derived = crypto.hkdfSync(
    'sha512',
    Buffer.from(sharedSecret),
    Buffer.from(salt),
    Buffer.from(PQC_STANDARDS.suiteId, 'utf8'),
    32
  );
  return Buffer.from(derived);
}

/**
 * Canonical JSON serialization for deterministic signing.
 */
export function canonicalizeForPqc(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeForPqc).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalizeForPqc(value[k])}`).join(',')}}`;
}

/**
 * Signs a structured payload using NIST FIPS 204 ML-DSA-65.
 */
export function quantumSignRecord(payloadObj, dsaSecretKey = null) {
  const keys = getServerQuantumKeys();
  const sk = dsaSecretKey || keys.dsa.secretKey;
  const canonical = canonicalizeForPqc(payloadObj);
  const digest = crypto.createHash('sha512').update(canonical, 'utf8').digest();
  const signature = ml_dsa65.sign(new Uint8Array(digest), sk);

  return {
    alg: PQC_STANDARDS.signature,
    suite: PQC_STANDARDS.suiteId,
    keyId: keys.fingerprints.dsa,
    digest: digest.toString('hex'),
    signature: Buffer.from(signature).toString('base64url'),
    signedAt: new Date().toISOString()
  };
}

/**
 * Verifies a NIST FIPS 204 ML-DSA-65 signature seal against the payload.
 */
export function quantumVerifyRecord(payloadObj, seal, dsaPublicKey = null) {
  if (!seal || !seal.signature || !seal.digest) return false;
  try {
    const keys = getServerQuantumKeys();
    const pk = dsaPublicKey || keys.dsa.publicKey;
    const canonical = canonicalizeForPqc(payloadObj);
    const computedDigest = crypto.createHash('sha512').update(canonical, 'utf8').digest();
    if (computedDigest.toString('hex') !== seal.digest) return false;
    const sigBytes = new Uint8Array(Buffer.from(seal.signature, 'base64url'));
    return ml_dsa65.verify(sigBytes, new Uint8Array(computedDigest), pk);
  } catch {
    return false;
  }
}

/**
 * Encrypts a JSON-serializable payload using Hybrid Post-Quantum Cryptography:
 * ML-KEM-768 Key Encapsulation + HKDF-SHA-512 + AES-256-GCM.
 */
export function quantumEncryptPayload(payloadObj, kemPublicKey = null) {
  const keys = getServerQuantumKeys();
  const pk = kemPublicKey || keys.kem.publicKey;
  const { cipherText: kemCipherText, sharedSecret } = ml_kem768.encapsulate(pk);

  const salt = crypto.randomBytes(32);
  const aesKey = deriveAes256Key(sharedSecret, salt);
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  cipher.setAAD(Buffer.from(PQC_STANDARDS.suiteId, 'utf8'));

  const plaintext = Buffer.from(JSON.stringify(payloadObj), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    alg: `${PQC_STANDARDS.kem}+${PQC_STANDARDS.symmetric}`,
    suite: PQC_STANDARDS.suiteId,
    keyId: keys.fingerprints.kem,
    kemCipherText: Buffer.from(kemCipherText).toString('base64url'),
    salt: salt.toString('base64url'),
    iv: iv.toString('base64url'),
    authTag: authTag.toString('base64url'),
    ciphertext: encrypted.toString('base64url'),
    encryptedAt: new Date().toISOString()
  };
}

/**
 * Decrypts a Hybrid Post-Quantum encrypted envelope.
 */
export function quantumDecryptPayload(envelope, kemSecretKey = null) {
  if (!envelope || !envelope.kemCipherText || !envelope.ciphertext) {
    throw new Error('Invalid post-quantum encrypted envelope');
  }
  const keys = getServerQuantumKeys();
  const sk = kemSecretKey || keys.kem.secretKey;

  const kemCtBytes = new Uint8Array(Buffer.from(envelope.kemCipherText, 'base64url'));
  const sharedSecret = ml_kem768.decapsulate(kemCtBytes, sk);
  const salt = Buffer.from(envelope.salt, 'base64url');
  const aesKey = deriveAes256Key(sharedSecret, salt);
  const iv = Buffer.from(envelope.iv, 'base64url');
  const authTag = Buffer.from(envelope.authTag, 'base64url');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
  decipher.setAAD(Buffer.from(PQC_STANDARDS.suiteId, 'utf8'));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

/**
 * Builds both a hybrid encrypted privacy envelope and a FIPS 204 ML-DSA-65 integrity seal
 * for a booking requisition record.
 */
export function createBookingQuantumSeal(booking) {
  const coreFields = {
    event_name: booking.event_name || '',
    user_email: (booking.user_email || '').trim().toLowerCase(),
    coordinator: booking.coordinator || '',
    institute: booking.institute || 'VSIT',
    venue: booking.venue || '',
    classroom_lab_details: booking.classroom_lab_details || null,
    start_time: booking.start_time || '',
    end_time: booking.end_time || '',
    attendees: booking.attendees || '',
    status: booking.status || 'pending'
  };

  const pqcSeal = quantumSignRecord(coreFields);
  const pqcEnvelope = quantumEncryptPayload({
    user_email: coreFields.user_email,
    coordinator: coreFields.coordinator,
    external_participants: booking.external_participants || 'No',
    budget_doc_name: booking.budget_doc_name || null,
    sealed_at: pqcSeal.signedAt
  });

  return { pqcSeal, pqcEnvelope };
}
