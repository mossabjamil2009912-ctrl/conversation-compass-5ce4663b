import { createFileRoute } from "@tanstack/react-router";
import { AddEngineers } from "@/components/EngineerForm";

export const Route = createFileRoute("/acts_/add")({
  head: () => ({ meta: [
    { title: "ACTES — إضافة مهندسين" },
    { name: "robots", content: "noindex" },
    { name: "description", content: "صفحة إضافة بيانات المهندسين إلى بوابة أكتس للطاقة الشمسية." },
    { property: "og:title", content: "ACTES — إضافة مهندسين" },
    { property: "og:description", content: "إضافة المهندسين إلى بوابة أكتس عبر رابط الإضافة الخاص." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AddEngineers,
});
