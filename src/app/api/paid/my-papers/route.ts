import { NextRequest, NextResponse } from 'next/server';
import { isStudentSession, requireStudent } from '@/lib/student/auth';
import { listStudentPapers } from '@/lib/paid/my-papers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const student = await requireStudent(req);
  if (!isStudentSession(student)) return student;

  try {
    const papers = await listStudentPapers(student.userId);
    return NextResponse.json({ papers });
  } catch (err) {
    console.error('[MY PAPERS]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not load purchased papers.' }, { status: 500 });
  }
}
