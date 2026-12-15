import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("privacy");

export default function Page() {
  return <PublicSubpage page="privacy" />;
}
