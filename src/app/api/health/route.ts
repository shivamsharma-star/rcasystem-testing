import { NextResponse } from 'next/server';
import { isFirebaseAdminConfigured } from '@/lib/firebase/admin';
import { isRazorpayConfigured } from '@/lib/payments/razorpay';
import { isGoogleDriveConfigured } from '@/lib/google/drive';

export async function GET() {
  return NextResponse.json({
    ok: true,
    firebaseAdmin: isFirebaseAdminConfigured,
    googleDrive: isGoogleDriveConfigured(),
    razorpay: isRazorpayConfigured,
    timestamp: new Date().toISOString(),
  });
}
