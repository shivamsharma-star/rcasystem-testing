import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import {
  isGoogleDriveConfiguredAsync,
  uploadFileToGoogleDrive,
} from '@/lib/google/drive';
import { saveMediaAsset } from '@/lib/firebase/repository';
import type { MediaAssetRecord } from '@/types/rca';

const MAX_CUSTOMER_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const user = await verifyStaffFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: 'Only studio administrators can upload images or videos.' },
      { status: 403 }
    );
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;

  if (!(await isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken))) {
    return NextResponse.json(
      {
        error:
          'Google Drive upload is not connected yet. Please sign in with Google or ask studio admin to connect Google Drive.',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'customer-uploads');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Only image files are allowed for customer uploads.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_CUSTOMER_FILE_BYTES) {
      return NextResponse.json(
        { error: 'Image size must be 10 MB or smaller.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const uploaded = await uploadFileToGoogleDrive({
      buffer,
      filename: safeName,
      mimeType: file.type,
      bearerToken,
      googleAccessToken,
    });

    const asset: MediaAssetRecord = {
      id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      driveFileId: uploaded.driveFileId,
      url: uploaded.url,
      streamUrl: uploaded.streamUrl,
      webViewLink: uploaded.webViewLink,
      name: file.name,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      folder,
      storageProvider: 'google_drive',
      uploadedBy: user.email || user.uid,
      createdAt: new Date().toISOString(),
    };

    await saveMediaAsset(asset);
    return NextResponse.json({ url: uploaded.url, asset, provider: 'google_drive' }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Google Drive upload failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
