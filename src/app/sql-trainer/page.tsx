import { SqlTrainerClient } from "@/components/sql-trainer/sql-trainer-client";
import { sqlTrainerExercises } from "@/features/sql-trainer/exercises";

export default async function SqlTrainerPage({ searchParams }: { searchParams: Promise<{ exercise?: string; level?: string }> }) {
  const params = await searchParams;
  const exercise = sqlTrainerExercises.find((item) => item.id === params.exercise) ?? sqlTrainerExercises.find((item) => item.level === params.level);
  return <SqlTrainerClient initialExerciseId={exercise?.id} />;
}
