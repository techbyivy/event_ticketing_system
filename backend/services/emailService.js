import axios from "axios";
import QRCode from "qrcode";

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const sendTicketEmail = async ({
  to,
  name,
  eventTitle,
  date,
  venue,
  ticketTypeName,
  codes,
}) => {
  // one QR image per ticket, attached as a PNG
  const attachments = [];
  for (let i = 0; i < codes.length; i++) {
    const png = await QRCode.toBuffer(codes[i], { width: 300 });
    attachments.push({
      name: `ticket-${i + 1}.png`,
      content: png.toString("base64"),
    });
  }

  const when = new Date(date).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "full",
    timeStyle: "short",
  });

  const codeList = codes
    .map((code, i) => `<li>Ticket ${i + 1}: <b>${escapeHtml(code)}</b></li>`)
    .join("");

  const htmlContent = `
    <h2>Your tickets are confirmed</h2>
    <p>Hi ${escapeHtml(name)}, thank you for your payment.</p>
    <p>
      <b>${escapeHtml(eventTitle)}</b><br>
      ${escapeHtml(when)}<br>
      ${escapeHtml(venue)}<br>
      Ticket type: ${escapeHtml(ticketTypeName)}
    </p>
    <p>Show the attached QR code (or the code below) at the entrance. Each ticket works once.</p>
    <ul>${codeList}</ul>
  `;

  await axios.post(
    "https://api.brevo.com/v3/smtp/email",
    {
      sender: { name: process.env.EMAIL_FROM_NAME, email: process.env.EMAIL_FROM },
      to: [{ email: to, name }],
      subject: `Your tickets for ${eventTitle}`,
      htmlContent,
      attachment: attachments,
    },
    {
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );
};