import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Bot, Headphones, LayoutGrid, MessagesSquare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBackLayer } from "@/lib/use-back-layer";
import { OPEN_ASSISTANT_EVENT } from "@/components/catalogs/CatalogAssistant";
import { supportList, supportSend, supportStart, supportState } from "@/lib/customer-support.functions";
import logo from "@/assets/actes-logo.png";

/** First customer screen: pick a system, or reach the assistant / technical support. */
export function CustomerStart({ onSystems, canChat }: { onSystems: () => void; canChat: boolean }) {
  const [menu, setMenu] = useState(false);
  const [chat, setChat] = useState(false);
  useBackLayer(menu, () => setMenu(false));
  useBackLayer(chat, () => setChat(false));
  const card = "flex w-full items-center gap-4 rounded-2xl border bg-card p-5 text-start shadow-sm transition hover:border-primary hover:shadow-md";
  return <div className="mx-auto flex max-w-md flex-col gap-4 p-5">
    <div className="text-center text-sm text-muted-foreground">أهلاً بك في أكتس، كيف نخدمك؟</div>
    <button type="button" onClick={onSystems} className={card}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><LayoutGrid className="h-6 w-6" /></span>
      <span className="min-w-0"><span className="block text-base font-bold">اختر نوع النظام</span><span className="block text-xs text-muted-foreground">احسب عرض سعر منظومتك</span></span>
    </button>
    <button type="button" onClick={() => setMenu(true)} className={card}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><MessagesSquare className="h-6 w-6" /></span>
      <span className="min-w-0"><span className="block text-base font-bold">المساعد الذكي والدعم الفني</span><span className="block text-xs text-muted-foreground">اسأل المساعد أو تحدث مع فريقنا</span></span>
    </button>
    {menu && !chat && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setMenu(false)}>
      <div dir="rtl" className="w-full max-w-sm rounded-2xl bg-background p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><span className="font-bold">المساعد الذكي والدعم الفني</span>
          <button type="button" aria-label="إغلاق" onClick={() => setMenu(false)} className="rounded-full p-1 hover:bg-muted"><X className="h-4 w-4" /></button></div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setChat(true)} className="flex flex-col items-center gap-2 rounded-xl border p-4 font-bold hover:border-primary"><Headphones className="h-7 w-7 text-primary" />الدعم الفني</button>
          <button type="button" onClick={() => { setMenu(false); window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT)); }} className="flex flex-col items-center gap-2 rounded-xl border p-4 font-bold hover:border-primary"><Bot className="h-7 w-7 text-primary" />المساعد الذكي</button>
        </div>
      </div>
    </div>}
    {chat && <SupportChat canChat={canChat} onClose={() => setChat(false)} />}
  </div>;
}

function SupportChat({ onClose, canChat }: { onClose: () => void; canChat: boolean }) {
  const qc = useQueryClient();
  const state = useServerFn(supportState), start = useServerFn(supportStart), list = useServerFn(supportList), send = useServerFn(supportSend);
  const who = useQuery({ queryKey: ["support-who"], queryFn: () => state(), enabled: canChat });
  const phone = who.data?.phone ?? null;
  const msgs = useQuery({ queryKey: ["support-msgs", phone], queryFn: () => list(), enabled: Boolean(phone), refetchInterval: 4000 });
  const [text, setText] = useState(""), [name, setName] = useState(""), [ph, setPh] = useState(""), [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.data]);
  const startM = useMutation({ mutationFn: () => start({ data: { phone: ph } }), onSuccess: () => { setErr(""); void qc.invalidateQueries({ queryKey: ["support-who"] }); }, onError: (e) => setErr(e instanceof Error ? e.message : "تعذر") });
  const sendM = useMutation({
    mutationFn: (t: string) => send({ data: name.trim() ? { text: t, name: name.trim() } : { text: t } }),
    onSuccess: () => { setText(""); setErr(""); void qc.invalidateQueries({ queryKey: ["support-msgs"] }); },
    onError: () => setErr("تعذر الإرسال، تحقق من الاتصال"),
  });
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 sm:p-4">
    <div dir="rtl" className="flex h-[calc(100dvh-4cm)] w-[calc(100vw-2cm)] flex-col overflow-hidden bg-background shadow-2xl sm:h-[calc(640px-4cm)] sm:max-w-[calc(24rem-2cm)] sm:rounded-[2rem] sm:border-8 sm:border-foreground">
      <div className="flex items-center gap-3 border-b bg-card px-3 py-2">
        <img src={logo} alt="ACTES" className="h-8 w-auto" />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">الدعم الفني — أكتس</div><div className="text-[11px] text-muted-foreground">نرد عليك هنا</div></div>
        <button type="button" aria-label="إغلاق الدعم الفني" onClick={onClose} className="rounded-full p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
      </div>
      {!canChat ? <p className="p-6 text-center text-sm text-muted-foreground">المحادثة متاحة للعملاء من رابط خدمة العملاء.</p>
        : !who.data ? <p className="p-6 text-center text-sm text-muted-foreground">{who.isError ? (who.error instanceof Error ? who.error.message : "تعذر الفتح") : "جارٍ الفتح..."}</p>
        : !phone ? <form className="flex flex-col gap-3 p-5" onSubmit={(e) => { e.preventDefault(); startM.mutate(); }}>
          <p className="text-sm">اكتب اسمك ورقم جوالك ليتواصل معك فريق الدعم.</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" className="h-11 rounded-lg border bg-background px-3 text-sm" />
          <input value={ph} onChange={(e) => setPh(e.target.value)} inputMode="tel" placeholder="رقم الجوال 77xxxxxxx" className="h-11 rounded-lg border bg-background px-3 text-sm" />
          {err && <p role="alert" className="text-xs text-destructive">{err}</p>}
          <Button type="submit" disabled={startM.isPending || ph.trim().length < 9}>بدء المحادثة</Button>
        </form>
        : <>
          <div className="flex-1 space-y-2 overflow-y-auto bg-muted/40 p-3">
            {(msgs.data ?? []).length === 0 && <p className="mt-8 text-center text-xs text-muted-foreground">اكتب رسالتك وسيرد عليك فريق الدعم الفني.</p>}
            {(msgs.data ?? []).map((m) => <div key={m.id} className={`flex ${m.direction === "customer" ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm shadow-sm ${m.direction === "customer" ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                {m.text}<div className="mt-1 text-[10px] opacity-70">{new Date(m.created_at).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" })}</div>
              </div></div>)}
            <div ref={endRef} />
          </div>
          {err && <p role="alert" className="px-3 text-xs text-destructive">{err}</p>}
          <form className="flex items-center gap-2 border-t p-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) sendM.mutate(t); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالتك..." aria-label="رسالة" className="h-11 min-w-0 flex-1 rounded-full border bg-background px-4 text-sm" />
            <Button type="submit" size="icon" aria-label="إرسال" disabled={sendM.isPending || !text.trim()} className="shrink-0 rounded-full"><ArrowUp className="h-4 w-4" /></Button>
          </form>
        </>}
    </div>
  </div>;
}
