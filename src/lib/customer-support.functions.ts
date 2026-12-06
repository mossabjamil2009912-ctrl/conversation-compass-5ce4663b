import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Preview = z.object({ pw: z.string().max(200), phone: z.string().max(30), since: z.string().max(40) }).optional();

/** Who is chatting: the customer session, or a CRM preview guarded by the dashboard password. */
async function chatter(preview: z.infer<typeof Preview>): Promise<{ phone: string | null; since?: string | undefined }> {
  if (preview) {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(preview.pw, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
    const { normalizeYemeniPhone } = await import("./study-sms");
    return { phone: normalizeYemeniPhone(preview.phone) || null, since: preview.since };
  }
  const s = await customerSession();
  return { phone: s.data.phone ?? null, since: s.data.supportSince };
}

async function customerSession() {
  const { quoteSession } = await import("./quote-access.server");
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (!session.data.customer) throw new Error("افتح رابط خدمة العملاء أولاً");
  return session;
}

/** Who is chatting: the phone carried by the customer session, if any. */
export const supportState = createServerFn({ method: "POST" }).handler(async () => {
  const session = await customerSession();
  return { phone: session.data.phone ?? null };
});

/** A typed-in phone only sees messages from this point on, so nobody reads another person's history. */
export const supportStart = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }) => {
    const { normalizeYemeniPhone } = await import("./study-sms");
    const phone = normalizeYemeniPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال اليمني غير صحيح");
    const session = await customerSession();
    if (session.data.phone !== phone) await session.update({ ...session.data, phone, supportSince: new Date().toISOString() });
    return { phone };
  });

export const supportList = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ preview: Preview }).parse(d ?? {}))
  .handler(async ({ data: input }) => {
  const who = await chatter(input.preview);
  const phone = who.phone;
  if (!phone) return [];
  const { storedPhone } = await import("./support-channel");
  const { supabaseAdmin } = await import("@/lib/db.server");
  const { data: c } = await supabaseAdmin.from("customers").select("id").eq("phone", storedPhone(phone)).maybeSingle();
  if (!c) return [];
  let q = supabaseAdmin.from("messages").select("id, direction, text, created_at").eq("customer_id", c.id);
  if (who.since) q = q.gte("created_at", who.since);
  const { data: rows } = await q.order("created_at", { ascending: false }).limit(200);
  return (rows ?? []).reverse();
});

export const supportSend = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().trim().min(1).max(2000), name: z.string().trim().max(120).optional(), preview: Preview }).parse(d))
  .handler(async ({ data }) => {
    const who = await chatter(data.preview);
    if (!who.phone) throw new Error("اكتب رقم جوالك أولاً");
    const { storedPhone } = await import("./support-channel");
    const phone = storedPhone(who.phone);
    const { supabaseAdmin } = await import("@/lib/db.server");
    const now = new Date().toISOString();
    let { data: c } = await supabaseAdmin.from("customers").select("id, unread, blocked, name").eq("phone", phone).maybeSingle();
    if (!c) {
      const ins = await supabaseAdmin.from("customers").insert({ phone, name: data.name || null, last_message: data.text, last_at: now }).select("id, unread, blocked, name").single();
      if (ins.error || !ins.data) throw new Error("تعذر الإرسال");
      c = ins.data;
    }
    const { error } = await supabaseAdmin.from("messages").insert({ customer_id: c.id, direction: "customer", kind: "text", text: data.text });
    if (error) throw new Error("تعذر الإرسال");
    await supabaseAdmin.from("customers").update({
      app_chat: true, support_mode: true, unread: (c.unread ?? 0) + 1, last_message: data.text, last_at: now,
      ...(c.blocked ? {} : { deleted_at: null }), ...(!c.name && data.name ? { name: data.name } : {}),
    }).eq("id", c.id);
    const { data: open } = await supabaseAdmin.from("support_tickets").select("id").eq("customer_id", c.id).neq("status", "resolved").limit(1);
    if (!open?.length) await supabaseAdmin.from("support_tickets").insert({ phone, customer_id: c.id, name: c.name ?? data.name ?? null, issue_type: "محادثة من تطبيق العملاء", description: data.text });
    return { ok: true };
  });
