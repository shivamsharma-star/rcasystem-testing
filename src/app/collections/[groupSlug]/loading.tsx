import React from 'react';
import { GalleryGridSkeleton } from '@/components/ui/Shimmer';

export default function CollectionLoading() {
  return <GalleryGridSkeleton count={6} />;
}
