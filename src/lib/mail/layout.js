import { escapeHtml } from "@/lib/mail/escape";

/**
 * Shared chrome for every Relay email.
 *
 * The reference design is otp-template.js: a black brand rail on the left with
 * the wordmark and blue dot, then a white content column with a large heading,
 * muted greeting, body copy and the grey sign-off. Every other email used its
 * own layout, so this extracts the rail once and makes them all identical.
 *
 * Content column is 600 - 180 rail - 40/44 padding = ~336px of readable width,
 * which is why body paragraphs are capped at 340px like the reference.
 */
export function emailShell({ title, inner }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#e5e7eb; font-family:'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#e5e7eb; padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px; max-width:600px; background-color:#ffffff;">

          <tr>
            <td>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td class="relay-rail" width="180" style="width:180px; background-color:#0A0A0A; vertical-align:middle; text-align:center; padding:0;">

                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding:220px 10px 40px;">
                          <table role="presentation" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="vertical-align:middle; padding-right:6px;">
                                <svg width="72" height="72" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
                                  <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="#ffffff"/>
                                </svg>
                              </td>
                              <td style="vertical-align:middle;">
                                <span style="font-size:56px; font-weight:700; font-style:italic; color:#ffffff; letter-spacing:-2px; font-family:'Segoe UI', system-ui, sans-serif; line-height:1;">relay</span>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td align="center" style="padding-bottom:48px;">
                          <div style="width:10px; height:10px; border-radius:50%; background-color:#2563EB; display:inline-block;"></div>
                        </td>
                      </tr>
                    </table>

                  </td>

                  <td class="relay-body" style="padding:48px 40px 48px 44px; vertical-align:top;">

                    <h1 style="margin:0; font-size:28px; font-weight:700; color:#0A0A0A; letter-spacing:-0.5px; line-height:1.3;">
                      ${title}
                    </h1>

                    ${inner}

                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
  <style>
    /* Rail is decorative: drop it and go full width once the mail client is
       narrower than the fixed 600px table, otherwise every email clips. */
    @media (max-width: 620px) {
      .relay-rail { display: none !important; }
      .relay-body { padding: 32px 24px !important; }
      table { width: 100% !important; }
    }
  </style>
</body>
</html>`;
}

/** Grey sign-off, identical on every email. */
export function signoff(marginTop = 48) {
  return `
    <p style="margin:${marginTop}px 0 0; font-size:12px; color:#9CA3AF; line-height:1.5;">
      Relay. Keep work moving.
    </p>`;
}

/** Muted greeting line ("Hi Name,"). */
export function greeting(text) {
  return `
    <p style="margin:36px 0 0; font-size:14px; color:#6B6B6B; line-height:1.5;">
      ${escapeHtml(text)}
    </p>`;
}

/** Primary body paragraph. */
export function paragraph(html, { marginTop = 12 } = {}) {
  return `
    <p style="margin:${marginTop}px 0 0; font-size:14px; color:#0A0A0A; line-height:1.6; max-width:340px;">
      ${html}
    </p>`;
}

/** Blue CTA button, matching the rail dot / code underline. */
export function button(label, href) {
  return `
    <div style="margin-top:36px;">
      <a href="${escapeHtml(href)}" style="display:inline-block; background-color:#2563EB; color:#ffffff; text-decoration:none; font-size:14px; font-weight:600; padding:14px 32px; border-radius:8px;">
        ${escapeHtml(label)}
      </a>
    </div>`;
}

/** The short blue rule that separates content from the expiry note. */
export function blueRule(marginTop = 36) {
  return `
    <div style="width:200px; height:4px; background-color:#2563EB; margin-top:${marginTop}px; border-radius:2px;"></div>`;
}

/**
 * Task card used by the reminder and digest emails so both list work the same
 * way. Fits the ~336px content column.
 */
export function taskCard({ title, href, badge, rows = [] }) {
  const titleHtml = href
    ? `<a href="${escapeHtml(href)}" style="color:#0A0A0A; text-decoration:none;">${escapeHtml(title)}</a>`
    : escapeHtml(title);

  const body = [
    badge
      ? `<div style="margin-bottom:8px;">
           <span style="display:inline-block; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; ${badge.style}">${escapeHtml(badge.text)}</span>
         </div>`
      : "",
    `<div style="font-size:14px; font-weight:600; color:#0A0A0A; line-height:1.4;">${titleHtml}</div>`,
    ...rows.filter(Boolean).map(
      (r) => `<div style="font-size:12px; color:#6B6B6B; line-height:1.5; margin-top:4px;">${r}</div>`
    ),
  ].join("");

  return `
    <div style="border:1px solid #E5E7EB; border-radius:10px; padding:14px 16px; margin-bottom:12px; background-color:#ffffff;">
      ${body}
    </div>`;
}
