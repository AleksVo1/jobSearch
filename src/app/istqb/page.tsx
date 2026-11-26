import { IstqbPractice } from "@/components/istqb/istqb-practice";

export const dynamic = "force-static";

export const metadata = {
  title: "ISTQB CTFL | Job Search Workspace",
  description: "Повний банк україномовних питань ISTQB CTFL з офіційних зразків A-D.",
};

export default function IstqbPage() {
  return <IstqbPractice />;
}
