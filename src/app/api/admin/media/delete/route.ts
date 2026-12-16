import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import { deleteFileFromGoogleDrive, isGoogleDriveConfiguredAsync } from '@/lib/google/drive';
import { deleteMediaAsset, getMediaAssetById } from '@/lib/firebase/repository';

async function handleDelete(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized admin access' }, { status: 401 });
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;

  let body: { assetId?: string; driveFileId?: string } = {};
  try {
    body = (await request.json()) as { assetId?: string; driveFileId?: string };
  } catch {
    const url = new URL(request.url);
    body = {
      assetId: url.searchParams.get('assetId') || undefined,
      driveFileId: url.searchParams.get('driveFileId') || undefined,
    };
  }

  const assetId = (body.assetId || '').trim();
  let driveFileId = (body.driveFileId || '').trim();

  if (assetId && !driveFileId) {
    const existing = await getMediaAssetById(assetId);
    if (existing?.driveFileId) {
      driveFileId = existing.driveFileId;
    }
  }

  if (!assetId && !driveFileId) {
    return NextResponse.json(
      { error: 'Either assetId or driveFileId is required to delete media.' },
      { status: 400 }
    );
  }

  let driveResult: { deleted: boolean; notFound?: boolean } = { deleted: false };

  if (driveFileId) {
    if (!(await isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken))) {
      return NextResponse.json(
        {
          error:
            'Google Drive is not connected yet. Sign in with Google (with Drive permission) or connect Google Drive in Admin before deleting from Drive.',
        },
        { status: 503 }
      );
    }

    try {
      driveResult = await deleteFileFromGoogleDrive({
        driveFileId,
        bearerToken,
        googleAccessToken,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Drive delete failed';
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  if (assetId) {
    await deleteMediaAsset(assetId);
  }

  return NextResponse.json({
    ok: true,
    deletedAssetId: assetId || null,
    driveFileId: driveFileId || null,
    driveDeleted: driveResult.deleted,
    alreadyMissingInDrive: Boolean(driveResult.notFound),
  });
}

export async function POST(request: Request) {
  return handleDelete(request);
}

export async function DELETE(request: Request) {
  return handleDelete(request);
}
