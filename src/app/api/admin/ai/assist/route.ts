import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AIService } from '@/lib/ai/service';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

const aiAssistSchema = z.object({
  prompt: z.string().trim().min(1, 'Prompt is required').max(4000, 'Prompt too long'),
});

export async function POST(request: Request) {
  try {
    await requireStaff();
    const rawBody = await request.json().catch(() => null);
    const parsed = aiAssistSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid prompt is required' },
        { status: 400 }
      );
    }

    const res = await AIService.generate(parsed.data.prompt, {
      model: 'gemini',
      systemInstruction:
        'You are an AI assistant for Khabar Cut, an enterprise Indian news platform. Be professional, direct, factually accurate, and concise.',
    });

    return NextResponse.json({
      response: res.text,
      modelUsed: res.modelUsed,
      creditsUsed: res.creditsUsed,
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'AI assist failed');
  }
}
