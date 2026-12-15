import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("terms");

export default function Page() {
  return <PublicSubpage page="terms" />;
}
