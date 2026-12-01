const nodemailer = require('nodemailer');

const MAIL_USERNAME = process.env.MAIL_USERNAME || '';
const MAIL_PASSWORD = process.env.MAIL_PASSWORD || '';
const MAIL_SERVER = process.env.MAIL_SERVER || 'smtp.gmail.com';
const MAIL_PORT = parseInt(process.env.MAIL_PORT || '587', 10);
const MAIL_FROM_NAME = process.env.MAIL_FROM_NAME || 'Assembleia';

const transporter = nodemailer.createTransport({
  host: MAIL_SERVER,
  port: MAIL_PORT,
  secure: MAIL_PORT === 465,
  auth: MAIL_USERNAME ? { user: MAIL_USERNAME, pass: MAIL_PASSWORD } : undefined,
  // Certificate verification is intentionally left ON (the Node default).
  // The original Python version disabled hostname/certificate checks
  // (verify_mode = CERT_NONE), which allowed a man-in-the-middle to
  // intercept delegate access tokens sent by email. Do not disable this.
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function enviarTokenEmail(destinatario, nome, token, userId) {
  const safeName = escapeHtml(nome);
  const safeToken = escapeHtml(token);
  const safeId = escapeHtml(userId);

  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; max-width: 600px; background-color: #ffffff;">
        <h2 style="color: #002d62;">Assembleia Regional</h2>
        <p>Ol\u00e1, <b>${safeName}</b>!</p>
        <p>Seu c\u00f3digo de acesso para a vota\u00e7\u00e3o:</p>
        <div style="background-color: #f0f9ff; padding: 20px; text-align: center; margin: 20px 0; border: 2px dashed #002d62;">
            <h1 style="margin: 0; color: #002d62; letter-spacing: 5px; font-size: 2.5em;">${safeToken}</h1>
            <p style="margin: 5px 0 0 0;">ID: <b>${safeId}</b></p>
        </div>
        <p style="color: #be123c; font-size: 0.9em;">
            \u26a0\ufe0f Apresente-se \u00e0 mesa para liberar seu voto.
        </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${MAIL_FROM_NAME}" <${MAIL_USERNAME}>`,
      to: destinatario,
      subject: 'Codigo de Votacao - Assembleia',
      html,
    });
    console.log(`Email enviado para ${destinatario}`);
  } catch (err) {
    // Matches the original's "log and continue" behavior so a mail outage
    // doesn't block registration - but we never swallow this silently.
    console.error(`Falha ao enviar email para ${destinatario}:`, err.message);
  }
}

module.exports = { enviarTokenEmail };
