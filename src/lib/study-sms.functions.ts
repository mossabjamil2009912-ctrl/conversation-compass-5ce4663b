import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { STUDY_KINDS, SMS_COOLDOWN_MS, normalizeYemeniPhone, studySmsBody } from "@/lib/study-sms";

/** A finished system file: real size and a PDF header. */
export const isReadyPdf = (b: Uint8Array) => b.length >= 10_000 && String.fromCharCode(...b.slice(0, 5)) === "%PDF-";

const QC_API = "https://aalcgjgocszngpcqzjih.supabase.co/functions/v1/public-api";
const BUCKET = "study-files";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

/** Step 1: reserve a link code for a phone and return the merged PDF upload slot. */
export const prepareStudySms = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), customer: z.string().max(120).optional() }).parse(d))
  .handler(async ({ data }) => {
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال اليمني غير صحيح");
    const { supabaseAdmin: sb } = await import("@/lib/db.server");
    const since = new Date(Date.now() - SMS_COOLDOWN_MS).toISOString();
    const { count } = await sb.from("study_sms").select("id", { count: "exact", head: true }).eq("phone", phone).gte("created_at", since);
    if ((count ?? 0) > 0) return { skipped: true as const };
    const code = newCode();
    const { error } = await sb.from("study_sms").insert({ code, phone, customer: data.customer ?? null });
    if (error) throw new Error(error.message);
    const slots: { kind: string; path: string; token: string }[] = [];
    for (const kind of STUDY_KINDS) {
      const path = `${code}/${kind}.pdf`;
      const r = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
      if (r.error || !r.data) throw new Error(r.error?.message ?? "upload slot");
      slots.push({ kind, path, token: r.data.token });
    }
    return { skipped: false as const, code, slots };
  });

/** Step 2: after upload, build the system-file redirector link and send one SMS segment. */
export const sendStudySms = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().regex(/^[a-z0-9]{8}$/), origin: z.string().url() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: sb } = await import("@/lib/db.server");
    const { data: row } = await sb.from("study_sms").select("phone,status").eq("code", data.code).maybeSingle();
    if (!row || row.status !== "pending") throw new Error("طلب غير صالح");
    const { data: files } = await sb.storage.from(BUCKET).list(data.code);
    if (!(files ?? []).some((f) => f.name === "system.pdf")) throw new Error("لا توجد ملفات");
    const dl = await sb.storage.from(BUCKET).download(`${data.code}/system.pdf`);
    const bytes = dl.data ? new Uint8Array(await dl.data.arrayBuffer()) : null;
    if (!bytes || !isReadyPdf(bytes)) throw new Error("ملف المنظومة غير جاهز");
    const key = process.env["QUICKCONNECT_API_KEY"];
    if (!key) throw new Error("SMS not configured");
    const { buildStudyLink } = await import("@/lib/study-link.server");
    const shortLink = buildStudyLink(data.code);
    const res = await fetch(`${QC_API}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": data.code },
      body: JSON.stringify({ to: row.phone, body: studySmsBody(shortLink), channel: "sms" }),
    });
    const txt = await res.text();
    await sb.from("study_sms").update({ status: res.ok ? "sent" : "failed", error: res.ok ? null : txt.slice(0, 500) }).eq("code", data.code);
    if (!res.ok) throw new Error("تعذر إرسال الرسالة");
    return { ok: true };
  });
