CREATE TABLE "user_vacancies" (
  "owner_key" text NOT NULL,
  "vacancy_id" uuid NOT NULL REFERENCES "vacancies"("id") ON DELETE CASCADE,
  PRIMARY KEY ("owner_key", "vacancy_id")
);
--> statement-breakpoint
CREATE INDEX "user_vacancies_vacancy_idx" ON "user_vacancies" ("vacancy_id");
--> statement-breakpoint
CREATE TABLE "user_vacancy_sources" (
  "owner_key" text NOT NULL,
  "source" "vacancy_source" NOT NULL,
  PRIMARY KEY ("source", "owner_key")
);
--> statement-breakpoint
INSERT INTO "user_vacancies" ("owner_key", "vacancy_id")
SELECT "owner_key", "vacancy_id" FROM "applications" WHERE "owner_key" <> 'default'
UNION SELECT "owner_key", "vacancy_id" FROM "saved_vacancies" WHERE "owner_key" <> 'default'
UNION SELECT "owner_key", "vacancy_id" FROM "hidden_vacancies" WHERE "owner_key" <> 'default'
UNION SELECT "owner_key", "vacancy_id" FROM "notifications" WHERE "owner_key" <> 'default' AND "vacancy_id" IS NOT NULL
ON CONFLICT DO NOTHING;
