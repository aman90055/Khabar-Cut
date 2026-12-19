import { escapeHtml } from '@/lib/email/resend';

export interface TeamWelcomeEmailInput {
  fullName: string;
  email: string;
  roleName: string;
  loginUrl: string;
  adminUrl: string;
  tempPassword?: string | null;
  setPasswordUrl?: string | null;
  isResend?: boolean;
}

export function buildTeamWelcomeEmail(input: TeamWelcomeEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = escapeHtml(input.fullName);
  const safeEmail = escapeHtml(input.email);
  const safeRole = escapeHtml(input.roleName);
  const safeLoginUrl = escapeHtml(input.loginUrl);
  const safeAdminUrl = escapeHtml(input.adminUrl);
  const safePassword = input.tempPassword ? escapeHtml(input.tempPassword) : null;
  const safeSetPassUrl = input.setPasswordUrl ? escapeHtml(input.setPasswordUrl) : null;

  const subject = input.isResend
    ? `Khabar Cut न्यूज़ रूम लॉगिन विवरण — ${input.roleName}`
    : `स्वागत है ${input.fullName}! Khabar Cut टीम में आपका खाता तैयार है`;

  const credentialsBlock = safePassword
    ? `
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0;background:#F7F8FA;border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;">
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:13px;color:#727B89;width:140px;font-weight:600;">ईमेल / यूज़र आईडी</td>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:14px;color:#171A21;font-weight:700;">${safeEmail}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:13px;color:#727B89;font-weight:600;">पद / भूमिका (Role)</td>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:14px;color:#D71920;font-weight:700;">${safeRole}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#727B89;font-weight:600;">अस्थायी पासवर्ड</td>
          <td style="padding:12px 16px;font-size:15px;color:#101A2C;font-family:monospace;font-weight:700;letter-spacing:0.5px;">${safePassword}</td>
        </tr>
      </table>
    `
    : `
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0;background:#F7F8FA;border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;">
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:13px;color:#727B89;width:140px;font-weight:600;">ईमेल / यूज़र आईडी</td>
          <td style="padding:12px 16px;border-bottom:1px solid #E5E7EB;font-size:14px;color:#171A21;font-weight:700;">${safeEmail}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#727B89;font-weight:600;">पद / भूमिका (Role)</td>
          <td style="padding:12px 16px;font-size:14px;color:#D71920;font-weight:700;">${safeRole}</td>
        </tr>
      </table>
    `;

  const actionButtons = safeSetPassUrl
    ? `
      <div style="margin:24px 0;text-align:center;">
        <a href="${safeSetPassUrl}" style="display:inline-block;background:#D71920;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:8px;margin:4px;">
          पासवर्ड सेट करें व लॉगिन करें
        </a>
        <a href="${safeLoginUrl}" style="display:inline-block;background:#101A2C;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 22px;border-radius:8px;margin:4px;">
          लॉगिन पेज खोलें
        </a>
      </div>
    `
    : `
      <div style="margin:24px 0;text-align:center;">
        <a href="${safeLoginUrl}" style="display:inline-block;background:#D71920;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:8px;margin:4px;">
          न्यूज़रूम डैशबोर्ड में लॉगिन करें
        </a>
      </div>
    `;

  const html = `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F7F8FA;font-family:'Noto Sans Devanagari',Arial,Helvetica,sans-serif;color:#171A21;">
  <table role="presentation" style="width:100%;border-collapse:collapse;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" style="max-width:600px;width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:#101A2C;padding:24px 28px;border-bottom:4px solid #D71920;">
              <div style="font-size:24px;font-weight:900;color:#FFFFFF;letter-spacing:0.5px;">KHABAR <span style="color:#D71920;">CUT</span></div>
              <div style="font-size:10px;font-weight:700;color:#C8A45D;letter-spacing:2px;margin-top:4px;">FAST &bull; FACTUAL &bull; FEARLESS</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:21px;line-height:1.4;color:#101A2C;">
                नमस्कार ${safeName},
              </h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#374151;">
                ${
                  input.isResend
                    ? 'यह आपका <strong>Khabar Cut न्यूज़ रूम</strong> लॉगिन विवरण और खाता एक्सेस लिंक है।'
                    : 'बधाई हो! आपको <strong>Khabar Cut</strong> की संपादकीय टीम में शामिल कर लिया गया है। अब आप अपने पद के अनुसार न्यूज़ रूम डैशबोर्ड का उपयोग कर सकते हैं।'
                }
              </p>

              ${credentialsBlock}
              ${actionButtons}

              <div style="background:#FFFBEB;border-left:4px solid #C8A45D;padding:12px 14px;border-radius:6px;font-size:12px;line-height:1.6;color:#78350F;margin-top:20px;">
                <strong>सुरक्षा सूचना:</strong> पहली बार लॉगिन करने के बाद अपने <a href="${safeAdminUrl}/profile" style="color:#101A2C;font-weight:700;">प्रोफ़ाइल पेज</a> पर जाकर पासवर्ड अवश्य बदल लें। यह लॉगिन विवरण किसी अन्य के साथ साझा न करें।
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#F7F8FA;padding:18px 28px;border-top:1px solid #E5E7EB;text-align:center;font-size:12px;color:#727B89;">
              Khabar Cut Digital Media Platform &bull; <a href="https://khabarcut.in" style="color:#101A2C;text-decoration:none;font-weight:600;">khabarcut.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lines = [
    `नमस्कार ${input.fullName},`,
    '',
    input.isResend
      ? 'यह आपका Khabar Cut न्यूज़ रूम लॉगिन विवरण है।'
      : 'स्वागत है! आपको Khabar Cut की संपादकीय टीम में जोड़ दिया गया है।',
    '',
    `पद / भूमिका: ${input.roleName}`,
    `ईमेल: ${input.email}`,
    ...(input.tempPassword ? [`अस्थायी पासवर्ड: ${input.tempPassword}`] : []),
    '',
    ...(input.setPasswordUrl ? [`पासवर्ड सेट करें: ${input.setPasswordUrl}`] : []),
    `लॉगिन लिंक: ${input.loginUrl}`,
    `डैशबोर्ड लिंक: ${input.adminUrl}`,
    '',
    'सुरक्षा सूचना: पहली बार लॉगिन करने के बाद अपना पासवर्ड अवश्य बदल लें।',
    '— Khabar Cut Newsroom (https://khabarcut.in)',
  ];

  return { subject, html, text: lines.join('\n') };
}
