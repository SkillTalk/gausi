import { db } from '@/lib/db';

type AnswerMap = Record<string, string>;

type QuestionEval = {
  questionId: string;
  marksAwarded: number;
  maxMarks: number;
  feedback: string;
};

export async function evaluatePaidSubmission(submissionId: string): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  const submission = await db.paidSubmission.findUnique({
    where: { id: submissionId },
    include: {
      paidTest: { include: { questions: { orderBy: { order: 'asc' } } } },
    },
  });
  if (!submission) return;

  if (!apiKey) {
    await db.paidSubmission.update({
      where: { id: submissionId },
      data: { status: 'SUBMITTED' },
    });
    return;
  }

  const answers = (submission.answers ?? {}) as AnswerMap;
  const results: QuestionEval[] = [];

  for (const question of submission.paidTest.questions) {
    const studentAnswer = (answers[question.id] ?? '').trim();
    if (!studentAnswer) {
      results.push({
        questionId: question.id,
        marksAwarded: 0,
        maxMarks: question.maxMarks,
        feedback: 'No answer submitted.',
      });
      continue;
    }

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          max_tokens: 350,
          messages: [
            {
              role: 'system',
              content:
                'You evaluate Indian exam subjective answers. Return JSON only: {"marksAwarded": number, "feedback": string}. Marks must be between 0 and maxMarks. Feedback under 80 words.',
            },
            {
              role: 'user',
              content:
                `Max marks: ${question.maxMarks}\n` +
                `Question: ${question.questionEn}\n` +
                `Model answer: ${question.modelAnswerEn || question.modelAnswerHi}\n` +
                `Student answer: ${studentAnswer}`,
            },
          ],
        }),
      });

      if (!response.ok) throw new Error('OpenAI error');
      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = data.choices?.[0]?.message?.content ?? '{}';
      const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()) as {
        marksAwarded?: number;
        feedback?: string;
      };
      const marks = Math.max(0, Math.min(question.maxMarks, Number(parsed.marksAwarded) || 0));
      results.push({
        questionId: question.id,
        marksAwarded: marks,
        maxMarks: question.maxMarks,
        feedback: typeof parsed.feedback === 'string' ? parsed.feedback : 'Reviewed.',
      });
    } catch {
      results.push({
        questionId: question.id,
        marksAwarded: 0,
        maxMarks: question.maxMarks,
        feedback: 'AI review is pending. Admin will check this answer.',
      });
    }
  }

  await db.paidSubmission.update({
    where: { id: submissionId },
    data: {
      status: 'AI_REVIEWED',
      aiFeedback: results,
    },
  });
}
