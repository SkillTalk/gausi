import nodemailer from 'nodemailer';

export type EmailPayload = {
  to: string;
  subject: string;
  text: string;
};

function smtpConfigured(): boolean {
  return Boolean(process.env.EMAIL_HOST && process.env.EMAIL_FROM);
}

/**
 * Sends one transactional email.
 * Returns false when SMTP is not configured so callers can fall back
 * (development log) or fail closed (production).
 */
export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  if (!smtpConfigured()) return false;

  const port = Number(process.env.EMAIL_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure: port === 465,
    auth: process.env.EMAIL_USER
      ? { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      : undefined,
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
  });
  return true;
}

export function isEmailConfigured(): boolean {
  return smtpConfigured();
}

export async function sendLoginCode(email: string, code: string): Promise<'sent' | 'dev-logged' | 'unconfigured'> {
  const text =
    `Your GAUSI login code is ${code}.\n\n` +
    `It expires in 10 minutes. If you did not request this, you can ignore this email.`;

  if (smtpConfigured()) {
    await sendEmail({ to: email, subject: 'Your GAUSI login code', text });
    return 'sent';
  }

  if (process.env.NODE_ENV !== 'production') {
    console.info(`[AUTH OTP] ${email} code=${code} (SMTP not configured; development only)`);
    return 'dev-logged';
  }

  return 'unconfigured';
}
