import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import {
  isGoogleDriveConfiguredAsync,
  uploadFileToGoogleDrive,
} from '@/lib/google/drive';
import { saveMediaAsset } from '@/lib/firebase/repository';
import type { MediaAssetRecord } from '@/types/rca';

export async function POST(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized admin access' }, { status: 401 });
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;

  if (!(await isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken))) {
    return NextResponse.json(
      {
        error:
          'Google Drive is not connected yet. Sign in with Google (with Drive permission) or connect Google Drive in Admin.',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'catalogue');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || 'application/octet-stream';
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const uploaded = await uploadFileToGoogleDrive({
      buffer,
      filename: safeName,
      mimeType,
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
      uploadedBy: actor.email,
      createdAt: new Date().toISOString(),
    };

    await saveMediaAsset(asset);
    return NextResponse.json({ asset, provider: 'google_drive' }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Google Drive upload failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
