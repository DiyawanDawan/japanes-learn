import nodemailer from 'nodemailer'
import { OTP_EXPIRY_MINUTES } from './auth'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST || process.env.EMAIL_SMTP_HOST || ''
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_SMTP_PORT || 587)
  const secureEnv = process.env.SMTP_SECURE || process.env.EMAIL_SMTP_SECURE
  const secure = secureEnv !== undefined ? secureEnv === 'true' : port === 465
  const user = process.env.SMTP_USER || process.env.EMAIL_SMTP_USER || ''
  const pass = process.env.SMTP_PASS || process.env.EMAIL_SMTP_PASS || ''
  const fromEmail = process.env.SMTP_FROM || process.env.EMAIL_FROM || user
  const senderName = process.env.EMAIL_SENDER_NAME || 'ひらがな道場 Hiragana Dojo'

  return { host, port, secure, user, pass, fromEmail, senderName }
}

export function isSmtpConfigured(): boolean {
  const { host, user, pass } = getSmtpConfig()
  return Boolean(host && user && pass && !pass.includes('YOUR-'))
}

export async function sendOtpEmail(params: {
  toEmail: string
  name: string
  otpCode: string
  purpose?: 'activation' | 'reset-password'
}): Promise<{ delivered: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      error: 'Konfigurasi SMTP (SMTP_HOST/EMAIL_SMTP_HOST, USER, PASS) belum diisi di environment.',
    }
  }

  const { host, port, secure, user, pass, fromEmail, senderName } = getSmtpConfig()

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  })

  const fromAddress = fromEmail.includes('<') ? fromEmail : `"${senderName}" <${fromEmail}>`
  const safeName = escapeHtml(params.name)
  const safeOtp = escapeHtml(params.otpCode)
  const isReset = params.purpose === 'reset-password'
  const headerSubtitle = isReset ? 'Reset Password Akun Hiragana Dojo' : 'Aktivasi Akun Hiragana Dojo'
  const introText = isReset
    ? 'Kami menerima permintaan untuk mereset password akun <strong>Hiragana Dojo</strong> kamu. Masukkan kode OTP berikut untuk membuat password baru:'
    : 'Terima kasih telah mendaftar di <strong>Hiragana Dojo</strong>. Masukkan kode OTP berikut untuk mengaktifkan akun kamu:'
  const subjectText = isReset
    ? `Kode Reset Password OTP Hiragana Dojo: ${params.otpCode}`
    : `Kode Aktivasi OTP Hiragana Dojo: ${params.otpCode}`

  const html = `
  <!doctype html>
  <html lang="id">
    <body style="margin:0;padding:24px;background-color:#f9eaed;font-family:'Segoe UI',Roboto,sans-serif;color:#2b171b;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#fffafb;border-radius:20px;overflow:hidden;">
        <tr>
          <td style="background:#9e2431;padding:28px 32px;text-align:center;color:#fffafb;">
            <div style="font-size:24px;font-weight:700;letter-spacing:1px;">ひらがな道場</div>
            <div style="font-size:12px;color:#f9d7de;margin-top:4px;">${headerSubtitle}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 12px;font-size:15px;">Halo <strong>${safeName}</strong>,</p>
            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#6f4e56;">
              ${introText}
            </p>
            <div style="background:#f9eaed;border-radius:16px;padding:20px;text-align:center;margin:0 0 20px;">
              <span style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#c83e37;">
                ${safeOtp}
              </span>
            </div>
            <p style="margin:0 0 8px;font-size:13px;color:#6f4e56;">
              Kode ini berlaku selama <strong>${OTP_EXPIRY_MINUTES} menit</strong> dan hanya dapat digunakan satu kali.
            </p>
            <p style="margin:0;font-size:12px;color:#9e7a82;">
              Jika kamu tidak merasa melakukan permintaan ini, abaikan email ini.
            </p>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `

  try {
    await transporter.sendMail({
      from: fromAddress,
      to: params.toEmail,
      subject: subjectText,
      text: `Halo ${params.name},\n\nKode OTP kamu adalah: ${params.otpCode}\nKode berlaku selama ${OTP_EXPIRY_MINUTES} menit.\n`,
      html,
    })
    return { delivered: true }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengirim email OTP.'
    return { delivered: false, error: message }
  }
}
