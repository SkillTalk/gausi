import { NextRequest, NextResponse } from 'next/server';
import { readStudentSession } from '@/lib/student/auth';
import { getActiveGeneratedAccess, getUserPhone } from '@/lib/paid/access';
import { getPublishedGeneratedAccessMeta } from '@/lib/paid/generated-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } },
) {
  const session = await readStudentSession(req);

  // Logged-out visitors can see the paper immediately. Access lookup is only
  // needed after a verified student session exists.
  if (!session) {
    return NextResponse.json({
      signedIn: false,
      email: null,
      phone: null,
      hasAccess: false,
      expiresAt: null,
    });
  }

  const test = await getPublishedGeneratedAccessMeta({ slug: params.slug });
  if (!test || !test.isPaid) {
    return NextResponse.json({ error: 'Paid paper not found' }, { status: 404 });
  }

  const [access, phone] = await Promise.all([
    getActiveGeneratedAccess(session.userId, test.id),
    getUserPhone(session.userId),
  ]);

  return NextResponse.json({
    signedIn: true,
    email: session.email,
    phone,
    hasAccess: Boolean(access),
    expiresAt: access?.expiresAt ?? null,
  });
}
