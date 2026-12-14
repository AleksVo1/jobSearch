import { PublicSubpage, subpageMetadata } from "@/components/public-landing/subpage";

export const metadata = subpageMetadata("about");

export default function Page() {
  return <PublicSubpage page="about" />;
}
