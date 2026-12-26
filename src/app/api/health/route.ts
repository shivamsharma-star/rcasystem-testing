import { NextResponse } from 'next/server';
import { isFirebaseAdminConfigured } from '@/lib/firebase/admin';
import { isRazorpayConfiguredAsync } from '@/lib/payments/razorpay';
import { isGoogleDriveConfigured } from '@/lib/google/drive';
import { isEmailMailerConfigured } from '@/lib/email/welcome';

export async function GET() {
  const razorpay = await isRazorpayConfiguredAsync();
  return NextResponse.json({
    ok: true,
    firebaseAdmin: isFirebaseAdminConfigured,
    googleDrive: isGoogleDriveConfigured(),
    razorpay,
    emailMailer: isEmailMailerConfigured(),
    timestamp: new Date().toISOString(),
  });
}
