import { IstqbPractice } from "@/components/istqb/istqb-practice";

export const dynamic = "force-static";

export const metadata = {
  title: "ISTQB CTFL | Job Search Workspace",
  description: "Симуляція іспиту ISTQB CTFL і банк україномовних питань із зразків A–D.",
};

export default function IstqbPage() {
  return <IstqbPractice />;
}
