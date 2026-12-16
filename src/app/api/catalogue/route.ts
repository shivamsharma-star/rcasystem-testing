import { NextResponse } from 'next/server';
import { getAllCatalogueData } from '@/lib/firebase/repository';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const data = await getAllCatalogueData(false);
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' },
  });
}
