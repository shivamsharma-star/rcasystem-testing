import { NextResponse } from 'next/server';
import { getAllCatalogueData } from '@/lib/firebase/repository';

export async function GET() {
  const data = await getAllCatalogueData(false);
  return NextResponse.json(data);
}
