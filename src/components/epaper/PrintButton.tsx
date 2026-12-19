'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintButton() {
  return (
    <Button
      type="button"
      onClick={() => window.print()}
      className="bg-[#D90429] hover:bg-red-700 text-white font-bold gap-2 print:hidden"
    >
      <Printer className="w-4 h-4" /> प्रिंट / PDF डाउनलोड करें
    </Button>
  );
}
