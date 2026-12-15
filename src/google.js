import { env } from "./config.js";
import { escapeHtml, fetchWithTimeout, isValidHttpUrl, sanitizeFileName, toBase64Url } from "./utils.js";
import { formatTextBlockToHtml, markdownResumeToDocHtml } from "./format.js";

export async function getGoogleAccessToken() {
  const res = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID,
      client_secret: env.GMAIL_CLIENT_SECRET,
      refresh_token: env.GMAIL_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Google OAuth refresh failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  if (!data.access_token) throw new Error("Google OAuth response had no access_token");
  return data.access_token;
}

export async function uploadCvToGoogleDrive(accessToken, item, resumeMarkdown) {
  const name = `Fredrick_Mwangangi_CV - ${sanitizeFileName(item.role || "Remote Role")} (${sanitizeFileName(
    item.company || "Platform"
  )})`.slice(0, 180);

  const metadata = { name, mimeType: "application/vnd.google-apps.document" };
  if (env.DRIVE_FOLDER_ID) metadata.parents = [env.DRIVE_FOLDER_ID];

  const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "",
    markdownResumeToDocHtml(resumeMarkdown),
    `--${boundary}--`,
  ].join("\r\n");

  const res = await fetchWithTimeout(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    },
    60000
  );
  if (!res.ok) throw new Error(`Drive CV upload failed (${res.status}): ${await res.text()}`);
  return res.json();
}

export async function createGmailDraft(accessToken, item, materials, driveFile) {
  const link = item.link || "N/A";
  const linkHtml = isValidHttpUrl(link)
    ? `<a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`
    : escapeHtml(link);
  const cvUrl = driveFile?.webViewLink || "";
  const cvName = driveFile?.name || "Tailored CV (Google Drive)";
  const cvHtml = isValidHttpUrl(cvUrl)
    ? `<a href="${escapeHtml(cvUrl)}" style="color:#2563eb;font-weight:600;">${escapeHtml(cvName)}</a>`
    : escapeHtml(cvName);
  const row = (label, value) =>
    `<p style="margin:4px 0;font-size:13px;"><strong>${label}:</strong> ${value}</p>`;

  const html = `
<div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 760px;">
  <div style="background:#f3f4f6;border-left:4px solid #2563eb;padding:14px 16px;margin-bottom:20px;">
    <h2 style="margin:0 0 8px 0;font-size:16px;color:#111827;">Application Packet (score ${escapeHtml(item.score)}/10)</h2>
    ${row("Role", escapeHtml(item.role))}
    ${row("Platform / Company", escapeHtml(item.company))}
    ${row("Category", escapeHtml(item.category))}
    ${row("Compensation", escapeHtml(item.compensation))}
    ${row("Location", escapeHtml(item.location))}
    ${row("Deadline", escapeHtml(item.deadline))}
    ${row("Kenya eligible", escapeHtml(item.kenyaEligible))}
    ${row("Red flags", escapeHtml((item.redFlags || []).join(", ") || "None"))}
    ${row("Detected email", escapeHtml(materials.recipientEmail))}
    ${row("Suggested subject", escapeHtml(materials.subject))}
    ${row("Tailored CV", cvHtml)}
    ${row("Application link", linkHtml)}
    ${row("Match notes", escapeHtml(item.notes))}
  </div>
  <h3 style="border-bottom:1px solid #d1d5db;padding-bottom:6px;color:#111827;">Tailored Introduction Letter</h3>
  <div style="margin-bottom:20px;font-size:14px;">${formatTextBlockToHtml(materials.coverLetter)}</div>
  <p style="font-size:13px;color:#4b5563;background:#eff6ff;border:1px solid #bfdbfe;padding:10px 12px;border-radius:6px;">
    Your tailored CV is in Google Drive: ${cvHtml}. Review it, export as PDF/DOCX if needed, then apply.
  </p>
</div>`.trim();

  const raw = [
    `To: ${env.DRAFT_TO_EMAIL}`,
    `Subject: [REVIEW APPLICATION] ${item.role} at ${item.company}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    html,
  ].join("\r\n");

  const res = await fetchWithTimeout("https://gmail.googleapis.com/gmail/v1/users/me/drafts", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { raw: toBase64Url(raw) } }),
  });
  if (!res.ok) throw new Error(`Gmail draft failed (${res.status}): ${await res.text()}`);
}
