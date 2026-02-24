'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { SectionCards } from "@/components/section-cards"
import { MorphingSquare } from '@/components/ui/morphing-square';

function DashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const loginSuccess = searchParams.get('login');
    if (loginSuccess === 'success') {
      router.replace('/dashboard');
    }
  }, [searchParams, router]);

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <SectionCards />
    </div>
  )
}

export default function DashboardPage() {
  const t = useTranslations('common');
  return (
    <Suspense fallback={<div className="px-4 lg:px-6">
      <div className="flex items-center justify-center min-h-screen">
        <MorphingSquare message={t('loading')} />
      </div>
    </div>}>
      <DashboardContent />
    </Suspense>
  )
}
