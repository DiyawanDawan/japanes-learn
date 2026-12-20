import nodemailer from 'nodemailer'
import fs from 'node:fs'
import path from 'node:path'

// Load .env.local if present
const envLocalPath = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envLocalPath)) {
  const lines = fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

const host = process.env.EMAIL_SMTP_HOST || process.env.SMTP_HOST || 'smtp.gmail.com'
const port = Number(process.env.EMAIL_SMTP_PORT || process.env.SMTP_PORT || 465)
const secure = (process.env.EMAIL_SMTP_SECURE || process.env.SMTP_SECURE || 'true') === 'true'
const user = process.env.EMAIL_SMTP_USER || process.env.SMTP_USER
const pass = process.env.EMAIL_SMTP_PASS || process.env.SMTP_PASS
const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || user
const senderName = process.env.EMAIL_SENDER_NAME || 'Hiragana Dojo'
const targetEmail = process.argv[2] || user

async function main() {
  if (!user || !pass) {
    console.error('EMAIL_SMTP_USER / EMAIL_SMTP_PASS belum terisi.')
    process.exit(1)
  }

  console.log(`Menguji koneksi SMTP ke ${host}:${port} (secure=${secure}) sebagai ${user}...`)

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  })

  await transporter.verify()
  console.log('Koneksi SMTP berhasil diverifikasi!')

  const testOtp = '123456'
  const info = await transporter.sendMail({
    from: `"${senderName}" <${from}>`,
    to: targetEmail,
    subject: `[Test Manual] Kode OTP Hiragana Dojo: ${testOtp}`,
    text: `Ini adalah email uji coba manual SMTP.\nKode OTP contoh: ${testOtp}`,
  })

  console.log(`Email test berhasil dikirim ke ${targetEmail}! Message ID: ${info.messageId}`)
}

main().catch((err) => {
  console.error('Gagal test SMTP:', err)
  process.exit(1)
})
