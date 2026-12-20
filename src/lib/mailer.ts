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

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      !process.env.SMTP_PASS.includes('YOUR-'),
  )
}

export async function sendOtpEmail(params: {
  toEmail: string
  name: string
  otpCode: string
}): Promise<{ delivered: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      error: 'Konfigurasi SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) belum diisi di environment.',
    }
  }

  const port = Number(process.env.SMTP_PORT || 587)
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })

  const fromAddress = process.env.SMTP_FROM || `"ひらがな道場 Hiragana Dojo" <${process.env.SMTP_USER}>`
  const safeName = escapeHtml(params.name)
  const safeOtp = escapeHtml(params.otpCode)

  const html = `
  <!doctype html>
  <html lang="id">
    <body style="margin:0;padding:24px;background-color:#f6f1e7;font-family:'Segoe UI',Roboto,sans-serif;color:#1f2430;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#fffdf8;border-radius:20px;overflow:hidden;">
        <tr>
          <td style="background:#1d3557;padding:28px 32px;text-align:center;color:#fffdf8;">
            <div style="font-size:24px;font-weight:700;letter-spacing:1px;">ひらがな道場</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">Aktivasi Akun Hiragana Dojo</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 12px;font-size:15px;">Halo <strong>${safeName}</strong>,</p>
            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5d6473;">
              Terima kasih telah mendaftar di <strong>Hiragana Dojo</strong>. Masukkan kode OTP berikut untuk mengaktifkan akun kamu:
            </p>
            <div style="background:#f6f1e7;border-radius:16px;padding:20px;text-align:center;margin:0 0 20px;">
              <span style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#c83e37;">
                ${safeOtp}
              </span>
            </div>
            <p style="margin:0 0 8px;font-size:13px;color:#5d6473;">
              Kode ini berlaku selama <strong>${OTP_EXPIRY_MINUTES} menit</strong> dan hanya dapat digunakan satu kali.
            </p>
            <p style="margin:0;font-size:12px;color:#8d93a1;">
              Jika kamu tidak merasa mendaftar, abaikan email ini.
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
      subject: `Kode Aktivasi OTP Hiragana Dojo: ${params.otpCode}`,
      text: `Halo ${params.name},\n\nKode OTP aktivasi akun Hiragana Dojo kamu adalah: ${params.otpCode}\nKode berlaku selama ${OTP_EXPIRY_MINUTES} menit.\n`,
      html,
    })
    return { delivered: true }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal mengirim email OTP.'
    return { delivered: false, error: message }
  }
}
