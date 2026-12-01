const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
const MAIL_FROM_EMAIL = process.env.MAIL_FROM_EMAIL || process.env.MAIL_USERNAME || '';
const MAIL_FROM_NAME = process.env.MAIL_FROM_NAME || 'Assembleia';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function enviarTokenEmail(destinatario, nome, token, userId) {
  if (!BREVO_API_KEY || !MAIL_FROM_EMAIL) {
    console.error('Falha ao enviar email: BREVO_API_KEY ou MAIL_FROM_EMAIL não configurados.');
    return;
  }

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
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: MAIL_FROM_NAME, email: MAIL_FROM_EMAIL },
        to: [{ email: destinatario, name: nome }],
        subject: 'Codigo de Votacao - Assembleia',
        htmlContent: html,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorBody}`);
    }

    console.log(`Email enviado para ${destinatario}`);
  } catch (err) {
    console.error(`Falha ao enviar email para ${destinatario}:`, err.message);
  }
}

module.exports = { enviarTokenEmail };