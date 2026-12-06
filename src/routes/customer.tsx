import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CustomerExperience } from "@/components/CustomerExperience";
import logo from "@/assets/actes-logo.png";

export const Route = createFileRoute("/customer")({
  head: () => ({ meta: [
    { title: "أكتس — احسب عرض سعر منظومتك" },
    { name: "description", content: "احسب عرض سعر منظومة الطاقة الشمسية المناسبة لك من أكتس." },
    { property: "og:title", content: "أكتس — احسب عرض سعر منظومتك" },
    { property: "og:description", content: "احسب عرض سعر منظومة الطاقة الشمسية المناسبة لك من أكتس." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CustomerPage,
});

type InstallEvt = Event & { prompt: () => Promise<void> };

function CustomerPage() {
  const [evt, setEvt] = useState<InstallEvt | null>(null);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prev = link?.getAttribute("href");
    link?.setAttribute("href", "/customer.webmanifest");
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    setIos(!standalone && /iPhone|iPad/i.test(navigator.userAgent));
    const on = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvt); };
    window.addEventListener("beforeinstallprompt", on);
    return () => { window.removeEventListener("beforeinstallprompt", on); if (link && prev) link.setAttribute("href", prev); };
  }, []);
  return <div dir="rtl" className="flex min-h-screen flex-col bg-background lg:h-screen lg:overflow-hidden">
    <header className="flex shrink-0 items-center justify-center border-b border-border px-4 py-3">
      <span className="logo-fx"><img src={logo} alt="ACTES أكتس" className="h-10 w-auto" /></span>
    </header>
    {evt && <button type="button" onClick={() => { void evt.prompt(); setEvt(null); }} className="mx-auto mt-2 rounded-md border border-primary px-3 py-1 text-xs font-semibold text-primary">📱 تثبيت التطبيق</button>}
    {!evt && ios && <p className="mt-2 text-center text-xs text-muted-foreground">لتثبيت التطبيق: مشاركة ← إضافة إلى الشاشة الرئيسية</p>}
    <div className="min-h-0 flex-1"><CustomerExperience publicEntry /></div>
  </div>;
}
