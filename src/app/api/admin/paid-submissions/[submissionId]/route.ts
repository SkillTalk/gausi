import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { submissionId: string } },
) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });

  const submission = await db.paidSubmission.update({
    where: { id: params.submissionId },
    data: {
      adminMarks: typeof body.adminMarks === 'number' ? body.adminMarks : undefined,
      adminFeedback: typeof body.adminFeedback === 'string' ? body.adminFeedback : undefined,
      status: 'ADMIN_REVIEWED',
      reviewedAt: new Date(),
    },
  });
  return NextResponse.json({ submission });
}
