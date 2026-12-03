// Old category URL: categories now live on /learn as filter chips (?cat=).
import { redirect } from "next/navigation";

export default async function CategoryRedirect({ params }: { params: Promise<{ cat: string }> }) {
  const { cat } = await params;
  redirect(`/learn?cat=${encodeURIComponent(cat)}`);
}
