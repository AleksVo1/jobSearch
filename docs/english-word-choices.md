# Adding word-choice exercises

Every existing card keeps its stable ID, bilingual cue and explanation, full English example, and original canonical answer. A four-button exercise uses the same progress, review intervals and two-card retry spacing as the typing exercise. Picking an option is recognition practice, not a pronunciation, CEFR, or free-recall assessment.

Each new vocabulary card needs one canonical gap answer and three **editor-reviewed** distractors alongside its English sentence and Ukrainian/English cues:

```ts
{
  id: "work-13", // Example only. Use the corpus's approved stable ID namespace.
  deck: "general",
  cue: { en: "Buy or obtain something for a planned event", uk: "Придбати або дістати щось для запланованої події" },
  gap: "We need to ___ supplies for the workshop.",
  answer: "procure",
  alternatives: ["buy", "get", "obtain", "purchase"],
  distractors: ["discard", "count", "label"],
  example: "The team procured spare batteries before the workshop.",
  why: { en: "Procure is a formal way to say obtain.", uk: "Procure — формальніший відповідник слова obtain." },
}
```

- **Do not generate distractors by drawing randomly from a vocabulary list.** Read each option inside the sentence and against both cues. Same part of speech and a plausible setting are useful; an equally correct word, spelling variant, or paraphrase is not a distractor. English options do not change when switching the interface language.
- Use `accepted` for allowed spellings of the same target and `alternatives` for different expressions that also fit. Both are excluded from choices. All displayed options must be short plain text (up to 120 characters each) and distinct after normalising case, spaces, dashes and apostrophes. The option builder returns no choices if validation fails; typing still works. Every catalog card intended to support four buttons must pass the option checks before release.
- Keep the canonical word or phrase ID stable across editorial changes and distinct across meanings. Do not use a new ID for a spelling variant. Keep the existing 24 cards and their `work-*` / `qa-*` progress keys. Adding the larger corpus also requires a storage-capacity check and an agreed ID namespace; the first 24-card choice rollout does not migrate or enlarge stored progress.

## Vocabulary deck (separate, release-gated)

- The active release is the reviewed 2,000-word EN–UA vocabulary v3.1. Source digest: `b2efc8cf002bb9b5f4fe1bf2b6759bf09480ab91947e20f9cd6c79978bd4b272`. [Data notice and authors](../src/features/english-learning/vocabulary-b2efc8cf002b/DATA-NOTICE.md) and [CC BY-SA 4.0 legal text](../src/features/english-learning/vocabulary-b2efc8cf002b/CC-BY-SA-4.0.txt) accompany the licensed data. Original context and phrase decks retain their own provenance. Keep app code separate from the data license. The two original phrase decks and their progress remain available. Synthetic cases in `tests/fixtures/` are not publication content.
- For the approved EN–UA release, prepare a JSON array of 2,000–4,000 reviewed, unique cards. Each uses `deck: "vocabulary"`, an ASCII lowercase English lemma as `answer`, and the permanent ID `vocab-<lemma>`. Its three distinct single-word distractors must be inappropriate for the translation. Both cues contain the Ukrainian expression in «…». The English example equals `gap` with the one `___` filled by the answer. Supply Ukrainian and English explanations; use the named part of speech where useful. Do not change an old ID to mean a different word.
- After an editor and QA verify the source, translations, every set of choices, provenance and licensing, run `node scripts/pack-english-vocabulary.mjs <reviewed.json> <approved-sha256>` with Node 24 from a clean integration copy. The digest must match the file actually reviewed; it is not an editorial check. Include the source attribution notice, applicable license text, reviewed data, generated manifest and matching generated directory together. Keep the application code license separate. The renderer credits NGSL 1.2 (C. Browne, B. Culligan, J. Phillips), adapted under CC BY-SA 4.0. Re-check the attribution before using any other source.
- The manifest lists lemmas only. Content loads **on start**, in chunks of at most 40, and only for the selected five words. A failed load never starts a partial round or writes progress. The vocabulary deck has no text input. Normal buttons support both touch and keyboard. Practice remains local to the current identity. Existing v1 progress is read in place; there is no destructive migration. Review schedules can hold up to 4,096 entries in 512 KiB, including the original 24 phrases. The seen count includes hints and reveals; it is not a mastery estimate.
- Run `node --test tests/english-*.test.mjs`, the production build and focused browser checks on the exact packaged revision. Test a 320px phone in both languages and themes, switching decks mid-lesson, reload, a missing chunk, and the 2,024-entry case. Validate a **new** pack before retiring previous assets.

To reproduce the exact approved source file from the ordered batches (without tracking a second full copy of the data):

```sh
python3 - <<'PYTHON' > /tmp/jobsearch-vocabulary-en-uk.json
from pathlib import Path
directory = Path("src/features/english-learning/vocabulary-b2efc8cf002b")
rows = [row.removesuffix(",") for path in sorted(directory.glob("*.json"))
        for row in path.read_text(encoding="utf-8").splitlines()[1:-1]]
print("[\n" + ",\n".join(rows) + "\n]")
PYTHON
sha256sum /tmp/jobsearch-vocabulary-en-uk.json
```
