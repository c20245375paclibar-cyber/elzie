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
