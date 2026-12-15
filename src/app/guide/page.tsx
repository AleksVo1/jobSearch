import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("guide");

export default function Page() {
  return <PublicSubpage page="guide" />;
}
