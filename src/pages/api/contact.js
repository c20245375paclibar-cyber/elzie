import { CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL, RESEND_API_KEY } from "astro:env/server";
import { Resend } from "resend";

export const prerender = false;

function jsonResponse(status, message) {
    return new Response(JSON.stringify({ message }), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}

function successResponse(request) {
    if (request.headers.get("accept")?.includes("application/json")) {
        return jsonResponse(200, "Thank you! Your message has been sent.");
    }

    return new Response(null, {
        status: 303,
        headers: {
            Location: "/thanks",
            "Cache-Control": "no-store",
        },
    });
}

function formText(formData, key) {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
}

function escapeHtml(value) {
    const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    };

    return value.replace(/[&<>"']/g, (character) => entities[character]);
}

function contactEmailHtml(name, email, message) {
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message);

    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>New portfolio inquiry</title>
  </head>
  <body style="margin:0; padding:0; background-color:#fffaf2; color:#24181d; font-family:Arial, Helvetica, sans-serif;">
    <div style="display:none; max-height:0; overflow:hidden; opacity:0;">A new message has arrived through the Elsie Paclibar contact form.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse; background-color:#fffaf2;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%; max-width:620px; border:1px solid #eadfe0; border-radius:20px; border-collapse:separate; background-color:#ffffff; overflow:hidden;">
            <tr>
              <td style="padding:30px 36px; background-color:#70263a;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" valign="middle" width="42" height="42" style="width:42px; height:42px; border:1px solid #d6a84b; border-radius:50%; background-color:#fffaf2; color:#d6a84b; font-family:Georgia, 'Times New Roman', serif; font-size:15px; font-weight:bold;">EP</td>
                    <td style="padding-left:12px; color:#fffaf2; font-size:13px; font-weight:bold; letter-spacing:1.5px; text-transform:uppercase;">Elsie Paclibar</td>
                  </tr>
                </table>
                <p style="margin:28px 0 8px; color:#f0d99f; font-size:11px; font-weight:bold; letter-spacing:2px; text-transform:uppercase;">New portfolio inquiry</p>
                <h1 style="margin:0; color:#ffffff; font-family:Georgia, 'Times New Roman', serif; font-size:32px; font-weight:normal; line-height:1.2;">A new inquiry has arrived.</h1>
                <p style="margin:12px 0 0; color:#f3e8e9; font-size:14px; line-height:1.6;">Someone would love to create something meaningful.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 36px 36px;">
                <p style="margin:0 0 20px; color:#765f66; font-size:14px; line-height:1.7;">You received a new message through the contact form.</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f0e6d2; border-radius:12px; background-color:#fffaf2;">
                  <tr>
                    <td style="padding:16px 18px 8px; color:#765f66; font-size:10px; font-weight:bold; letter-spacing:1.5px; text-transform:uppercase;">From</td>
                  </tr>
                  <tr>
                    <td style="padding:0 18px 6px; color:#24181d; font-size:16px; font-weight:bold; line-height:1.5;">${safeName}</td>
                  </tr>
                  <tr>
                    <td style="padding:0 18px 16px; color:#70263a; font-size:14px; line-height:1.5; word-break:break-word;">${safeEmail}</td>
                  </tr>
                </table>
                <p style="margin:26px 0 10px; color:#70263a; font-size:11px; font-weight:bold; letter-spacing:1.8px; text-transform:uppercase;">Message</p>
                <div style="padding:20px; border:1px solid #eadfe0; border-left:3px solid #d6a84b; border-radius:10px; background-color:#ffffff; color:#24181d; font-size:15px; line-height:1.8; white-space:pre-wrap; word-break:break-word;">${safeMessage}</div>
                <p style="margin:24px 0 0; color:#765f66; font-size:13px; line-height:1.6;">Reply to this email to get back to ${safeName}.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 36px; border-top:1px solid #f0e6e1; color:#765f66; font-size:11px; line-height:1.6;">
                <span style="color:#70263a; font-weight:bold;">Elsie Paclibar</span> &nbsp;·&nbsp; Portfolio contact form
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function POST({ request }) {
    let formData;
    try {
        formData = await request.formData();
    } catch {
        return jsonResponse(400, "Invalid form submission.");
    }

    if (formText(formData, "website")) {
        return successResponse(request);
    }

    const name = formText(formData, "name");
    const email = formText(formData, "email");
    const message = formText(formData, "message");
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (
        !name ||
        !emailLooksValid ||
        !message ||
        name.length > 100 ||
        email.length > 254 ||
        message.length > 2000
    ) {
        return jsonResponse(400, "Please check your name, email, and message.");
    }

    if (!RESEND_API_KEY) {
        console.error("Missing RESEND_API_KEY");
        return jsonResponse(503, "Email service is not configured yet.");
    }

    const resend = new Resend(RESEND_API_KEY);
    let result;
    try {
        result = await resend.emails.send({
            from: CONTACT_FROM_EMAIL || "Elsie Jewelry <onboarding@resend.dev>",
            to: CONTACT_TO_EMAIL || "elsies.jewelry@gmail.com",
            replyTo: email,
            subject: `Portfolio inquiry from ${name}`,
            text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
            html: contactEmailHtml(name, email, message),
        });
    } catch (error) {
        console.error("Resend request failed:", error);
        return jsonResponse(502, "Email could not be sent. Please try again later.");
    }

    if (result.error) {
        console.error("Resend could not send the contact email:", result.error);
        return jsonResponse(502, "Email could not be sent. Please try again later.");
    }

    return successResponse(request);
}
