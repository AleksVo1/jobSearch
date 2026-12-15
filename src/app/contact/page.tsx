import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("contact");

export default function Page() {
  return <PublicSubpage page="contact" />;
}
