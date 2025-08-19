'use client';

import { Suspense } from 'react';
import { PlaygroundPageContent } from '@/components/ml-playground/results-page-content';

export default function ResultsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PlaygroundPageContent />
    </Suspense>
  );
}
