import { notFound } from "next/navigation";
import { SupportPage } from "@/components/shop/SupportPage";
import { supportPages, type SupportId } from "@/lib/support-content";

export default async function PolicyRoutePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = supportPages.find((p) => p.to === `/chinh-sach/${slug}`);
  if (!page) {
    notFound();
  }
  return <SupportPage id={page.id as SupportId} />;
}
