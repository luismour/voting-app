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

// Remove quebras de linha/caracteres de controle (usado no assunto e no texto puro).
function limparLinha(str) {
  return String(str).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

/**
 * Envia o código de acesso de UM evento.
 * `eventoNome` é opcional: se não for informado (chamadas antigas), o e-mail usa o texto genérico
 * "Assembleia". Retorna true se o Brevo aceitou o envio, false caso contrário.
 */
async function enviarTokenEmail(destinatario, nome, token, userId, eventoNome) {
  if (!BREVO_API_KEY || !MAIL_FROM_EMAIL) {
    console.error('Falha ao enviar email: BREVO_API_KEY ou MAIL_FROM_EMAIL não configurados.');
    return false;
  }

  const evento = eventoNome ? limparLinha(eventoNome).slice(0, 200) : '';
  const tituloEvento = evento || 'Assembleia';
  const safeEvento = escapeHtml(tituloEvento);

  const safeName = escapeHtml(nome);
  const safeToken = escapeHtml(token);
  const safeId = escapeHtml(userId);
  const safeFromName = escapeHtml(MAIL_FROM_NAME);

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Código de Votação - ${safeEvento}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f1f5f9; padding: 28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);">
          
          <!-- Cabeçalho -->
          <tr>
            <td style="background-color: #002d62; padding: 24px 28px; text-align: left; border-bottom: 4px solid #d97706;">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #fbbf24; margin-bottom: 4px;">
                Credenciamento Oficial
              </div>
              <h1 style="margin: 0; font-size: 21px; font-weight: 700; color: #ffffff; line-height: 1.3;">
                ${safeEvento}
              </h1>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding: 28px;">
              <p style="margin: 0 0 12px 0; font-size: 16px; line-height: 1.5; color: #0f172a;">
                Olá, <strong>${safeName}</strong>!
              </p>
              <p style="margin: 0 0 22px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                ${
                  evento
                    ? `Seu credenciamento no evento <strong>${safeEvento}</strong> foi registrado. Utilize o código abaixo para acessar o sistema de votação <strong>deste evento</strong>:`
                    : 'Seu credenciamento foi registrado. Utilize o código abaixo para acessar o sistema de votação durante a assembleia:'
                }
              </p>

              <!-- Caixa do Token -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafc; border: 1.5px dashed #002d62; border-radius: 10px; margin-bottom: 22px;">
                <tr>
                  <td align="center" style="padding: 22px 16px;">
                    <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #64748b; margin-bottom: 8px;">
                      Código de Acesso${evento ? ` &middot; ${safeEvento}` : ''}
                    </div>
                    <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #002d62; font-family: 'Courier New', Courier, monospace; line-height: 1.2;">
                      ${safeToken}
                    </div>
                    <div style="margin-top: 12px; display: inline-block; background-color: #e2e8f0; color: #1e293b; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px;">
                      ID do Delegado: ${safeId}
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Aviso de liberação -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fff1f2; border-left: 4px solid #be123c; border-radius: 6px;">
                <tr>
                  <td style="padding: 14px 16px; font-size: 13.5px; line-height: 1.5; color: #881337;">
                    <strong>Atenção:</strong> Apresente-se à mesa credenciadora para realizar o check-in e liberar o seu voto.${
                      evento
                        ? ` Este código e a liberação na mesa valem <strong>somente para o evento ${safeEvento}</strong>. Em outros eventos você receberá um código diferente.`
                        : ''
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="background-color: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; line-height: 1.5; color: #64748b;">
              Este código é pessoal e intransferível. Não o compartilhe com outras pessoas.<br />
              <span style="color: #94a3b8;">${safeFromName}</span>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const textContent = [
    `${tituloEvento} - Código de Votação`,
    '',
    `Olá, ${limparLinha(nome)}!`,
    evento ? `Evento: ${evento}` : null,
    `Seu código de acesso para a votação: ${token}`,
    `ID do Delegado: ${userId}`,
    '',
    'Atenção: Apresente-se à mesa para liberar seu voto.',
    evento ? `Este código e a liberação na mesa valem somente para o evento "${evento}".` : null,
    'Este código é pessoal e intransferível.',
  ]
    .filter((linha) => linha !== null)
    .join('\n');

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
        subject: `Código de Votação - ${tituloEvento}`,
        htmlContent: html,
        textContent,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorBody}`);
    }

    console.log(`Email enviado para ${destinatario}`);
    return true;
  } catch (err) {
    console.error(`Falha ao enviar email para ${destinatario}:`, err.message);
    return false;
  }
}

module.exports = { enviarTokenEmail };