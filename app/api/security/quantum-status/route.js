import { NextResponse } from 'next/server';
import { PQC_STANDARDS, getServerQuantumKeys } from '@/lib/quantumCrypto';

export async function GET() {
  const keys = getServerQuantumKeys();
  return NextResponse.json({
    active: true,
    zeroToleranceMode: true,
    standards: PQC_STANDARDS,
    keyFingerprints: keys.fingerprints,
    kemPublicKeyBytes: keys.kem.publicKey.length,
    dsaPublicKeyBytes: keys.dsa.publicKey.length,
    timestamp: new Date().toISOString()
  });
}
