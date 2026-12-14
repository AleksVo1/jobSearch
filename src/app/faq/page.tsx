import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("faq");

export default function Page() {
  return <PublicSubpage page="faq" />;
}
