import type {
  GrammarGapFillExercise,
  GrammarProofreaderExercise,
  GrammarSentenceCombiningExercise,
  GrammarTopic,
} from "../grammar";

export const advancedTopics: GrammarTopic[] = [
  {
    id: "b2_passive_reporting",
    level: "B2",
    title: {
      en: "Passive voice for reports and incidents",
      uk: "Пасивний стан для звітів та інцидентів",
    },
    summary: {
      en: "Keep technical reports objective by focusing on actions, systems, and results.",
      uk: "Робіть технічні звіти об’єктивними, фокусуючись на діях, системах і результатах.",
    },
    formula: "be + past participle (V3)",
    markers: ["was detected", "were updated", "has been resolved", "is monitored"],
    examples: [
      {
        correct: "The regression was detected during smoke testing.",
        translation: "Регресію виявили під час smoke-тестування.",
      },
      {
        correct: "The affected services have been restored.",
        translation: "Уражені сервіси було відновлено.",
      },
    ],
    commonMistake: {
      incorrect: "The issue was detect in production.",
      correct: "The issue was detected in production.",
    },
    exercises: [
      {
        id: "b2_passive_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the incident report with the passive form of “detect”.",
          uk: "Доповніть звіт про інцидент пасивною формою дієслова “detect”.",
        },
        sentenceBefore: "The regression",
        sentenceAfter: "during the final smoke test.",
        answers: ["was detected"],
        hint: {
          en: "Use Past Simple passive: was + V3.",
          uk: "Використайте Past Simple Passive: was + V3.",
        },
        explanation: {
          en: "The report emphasizes the regression, not the person who detected it.",
          uk: "Звіт підкреслює регресію, а не людину, яка її виявила.",
        },
      },
      {
        id: "b2_passive_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with the passive form of “update”.",
          uk: "Доповніть речення пасивною формою дієслова “update”.",
        },
        sentenceBefore: "All deployment instructions",
        sentenceAfter: "after the retrospective.",
        answers: ["were updated"],
        hint: {
          en: "The plural subject needs were + V3.",
          uk: "Підмет у множині вимагає were + V3.",
        },
        explanation: {
          en: "Were updated agrees with the plural subject instructions.",
          uk: "Were updated узгоджується з підметом instructions у множині.",
        },
      },
      {
        id: "b2_passive_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the status update with the Present Perfect passive of “resolve”.",
          uk: "Доповніть статус формою Present Perfect Passive дієслова “resolve”.",
        },
        sentenceBefore: "The authentication failure",
        sentenceAfter: ", and monitoring is stable.",
        answers: ["has been resolved"],
        hint: {
          en: "Use has been + V3 for a completed action with a current result.",
          uk: "Використайте has been + V3 для завершеної дії з актуальним результатом.",
        },
        explanation: {
          en: "Has been resolved connects the completed fix with the stable status now.",
          uk: "Has been resolved пов’язує завершене виправлення зі стабільним поточним станом.",
        },
      },
    ],
  },
  {
    id: "b2_complex_ideas",
    level: "B2",
    title: {
      en: "Linking complex ideas",
      uk: "Поєднання складних думок",
    },
    summary: {
      en: "Build clear arguments with contrast, cause, concession, and consequence.",
      uk: "Будуйте чіткі аргументи через контраст, причину, поступку та наслідок.",
    },
    formula: "although + clause · despite + noun / V-ing · whereas + clause",
    markers: ["although", "despite", "whereas", "therefore", "however"],
    examples: [
      {
        correct: "Although the deadline was tight, the team maintained test coverage.",
        translation: "Хоча дедлайн був стислим, команда зберегла тестове покриття.",
      },
      {
        correct: "The API is stable, whereas the mobile client still needs optimization.",
        translation: "API стабільний, тоді як мобільний клієнт усе ще потребує оптимізації.",
      },
    ],
    commonMistake: {
      incorrect: "Despite the build failed, we continued testing.",
      correct: "Although the build failed, we continued testing.",
    },
    exercises: [
      {
        id: "b2_link_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Add a linker that introduces a contrasting full clause.",
          uk: "Додайте сполучник, який вводить повне підрядне речення з контрастом.",
        },
        sentenceBefore: "",
        sentenceAfter: "the deadline was tight, the team maintained full regression coverage.",
        answers: ["although"],
        hint: {
          en: "The linker is followed by a subject and a verb.",
          uk: "Після сполучника стоять підмет і присудок.",
        },
        explanation: {
          en: "Although introduces a concessive clause: although the deadline was tight.",
          uk: "Although вводить підрядне речення поступки: although the deadline was tight.",
        },
      },
      {
        id: "b2_link_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the sentence with a linker followed by a noun phrase.",
          uk: "Доповніть речення сполучником, після якого вживається іменникова група.",
        },
        sentenceBefore: "",
        sentenceAfter: "the limited logs, we identified the root cause.",
        answers: ["despite"],
        hint: {
          en: "Use despite before the noun phrase the limited logs.",
          uk: "Перед іменниковою групою the limited logs використайте despite.",
        },
        explanation: {
          en: "Despite is followed by a noun phrase rather than a finite clause.",
          uk: "Після despite стоїть іменникова група, а не повне особове речення.",
        },
      },
      {
        id: "b2_link_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Add a linker that compares two contrasting systems.",
          uk: "Додайте сполучник для порівняння двох контрастних систем.",
        },
        sentenceBefore: "The web flow is stable,",
        sentenceAfter: "the mobile flow still fails intermittently.",
        answers: ["whereas"],
        hint: {
          en: "Use whereas to contrast two clauses directly.",
          uk: "Використайте whereas для прямого протиставлення двох речень.",
        },
        explanation: {
          en: "Whereas highlights the difference between the web and mobile flows.",
          uk: "Whereas підкреслює різницю між web- і mobile-флоу.",
        },
      },
    ],
  },
  {
    id: "c1_hedging_diplomacy",
    level: "C1",
    title: {
      en: "Hedging and diplomatic disagreement",
      uk: "Пом’якшення та дипломатична незгода",
    },
    summary: {
      en: "Challenge assumptions precisely while keeping discussions constructive.",
      uk: "Точно ставте припущення під сумнів, зберігаючи конструктивність дискусії.",
    },
    formula: "It seems / appears that… · might / may… · I would suggest…",
    markers: ["it seems", "it appears", "might", "may", "I would suggest", "to some extent"],
    examples: [
      {
        correct: "It seems that the estimate does not account for migration risk.",
        translation: "Схоже, оцінка не враховує ризик міграції.",
      },
      {
        correct: "I would suggest validating that assumption with production data.",
        translation: "Я б запропонував перевірити це припущення на production-даних.",
      },
    ],
    commonMistake: {
      incorrect: "You are wrong about the release risk.",
      correct: "I am not sure the current assessment fully reflects the release risk.",
    },
    exercises: [
      {
        id: "c1_hedge_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the diplomatic observation with “seem”.",
          uk: "Доповніть дипломатичне спостереження формою дієслова “seem”.",
        },
        sentenceBefore: "It",
        sentenceAfter: "that the estimate excludes the migration effort.",
        answers: ["seems"],
        hint: {
          en: "Use the impersonal hedge It seems that…",
          uk: "Використайте безособове пом’якшення It seems that…",
        },
        explanation: {
          en: "It seems that presents the concern as an observation rather than an accusation.",
          uk: "It seems that подає занепокоєння як спостереження, а не звинувачення.",
        },
      },
      {
        id: "c1_hedge_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Add a modal that makes the risk tentative rather than certain.",
          uk: "Додайте модальне дієслово, яке подає ризик як імовірний, а не гарантований.",
        },
        sentenceBefore: "This shortcut",
        sentenceAfter: "create additional maintenance cost later.",
        answers: ["might", "may", "could"],
        hint: {
          en: "Use a possibility modal before the base verb create.",
          uk: "Використайте модальне дієслово можливості перед базовою формою create.",
        },
        explanation: {
          en: "Might, may, or could communicates a plausible risk without overstating certainty.",
          uk: "Might, may або could передає правдоподібний ризик без надмірної категоричності.",
        },
      },
      {
        id: "c1_hedge_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the recommendation with a diplomatic conditional form.",
          uk: "Доповніть рекомендацію дипломатичною умовною формою.",
        },
        sentenceBefore: "I",
        sentenceAfter: "suggest validating the assumption with production data.",
        answers: ["would"],
        hint: {
          en: "Use would to soften a direct recommendation.",
          uk: "Використайте would, щоб пом’якшити пряму рекомендацію.",
        },
        explanation: {
          en: "I would suggest is more collaborative than a direct imperative.",
          uk: "I would suggest звучить більш партнерськи, ніж прямий наказ.",
        },
      },
    ],
  },
  {
    id: "c1_inversion_emphasis",
    level: "C1",
    title: {
      en: "Inversion for emphasis",
      uk: "Інверсія для підсилення",
    },
    summary: {
      en: "Use formal inversion to emphasize rare events, combined achievements, and critical sequences.",
      uk: "Використовуйте формальну інверсію для підсилення рідкісних подій, подвійних досягнень і критичних послідовностей.",
    },
    formula: "negative adverbial + auxiliary + subject + verb",
    markers: ["rarely", "never", "not only", "only after", "under no circumstances"],
    examples: [
      {
        correct: "Rarely do we see such a consistent performance improvement.",
        translation: "Рідко ми бачимо настільки стабільне покращення продуктивності.",
      },
      {
        correct: "Not only did we fix the defect, but we also prevented similar failures.",
        translation: "Ми не лише виправили дефект, а й запобігли подібним збоям.",
      },
    ],
    commonMistake: {
      incorrect: "Rarely we encounter this race condition.",
      correct: "Rarely do we encounter this race condition.",
    },
    exercises: [
      {
        id: "c1_inv_gap_01",
        type: "gap_fill",
        prompt: {
          en: "Complete the inverted sentence with the required auxiliary.",
          uk: "Доповніть інверсійне речення необхідним допоміжним дієсловом.",
        },
        sentenceBefore: "Rarely",
        sentenceAfter: "we encounter this race condition in staging.",
        answers: ["do"],
        hint: {
          en: "After rarely, invert the Present Simple auxiliary and subject.",
          uk: "Після rarely поміняйте місцями допоміжне дієслово Present Simple і підмет.",
        },
        explanation: {
          en: "Rarely do we encounter uses auxiliary-subject inversion for formal emphasis.",
          uk: "Rarely do we encounter використовує інверсію допоміжного дієслова й підмета для формального підсилення.",
        },
      },
      {
        id: "c1_inv_gap_02",
        type: "gap_fill",
        prompt: {
          en: "Complete the Past Simple inversion after “Not only”.",
          uk: "Доповніть інверсію Past Simple після “Not only”.",
        },
        sentenceBefore: "Not only",
        sentenceAfter: "we fix the defect, but we also added a regression test.",
        answers: ["did"],
        hint: {
          en: "Use did before the subject; the main verb remains fix.",
          uk: "Використайте did перед підметом; основне дієслово лишається у формі fix.",
        },
        explanation: {
          en: "Not only did we fix emphasizes the first of two related achievements.",
          uk: "Not only did we fix підсилює перше з двох пов’язаних досягнень.",
        },
      },
      {
        id: "c1_inv_gap_03",
        type: "gap_fill",
        prompt: {
          en: "Complete the inversion after an “Only after” clause.",
          uk: "Доповніть інверсію після підрядної частини з “Only after”.",
        },
        sentenceBefore: "Only after we reproduced the issue",
        sentenceAfter: "we understand the actual impact.",
        answers: ["did"],
        hint: {
          en: "Invert the auxiliary in the main clause: did we understand.",
          uk: "Зробіть інверсію в головній частині: did we understand.",
        },
        explanation: {
          en: "Only after triggers inversion in the following main clause.",
          uk: "Only after спричиняє інверсію в наступній головній частині.",
        },
      },
    ],
  },
];

export const advancedSentenceCombiningExercises: GrammarSentenceCombiningExercise[] = [
  {
    id: "b2_passive_combine_01",
    topicId: "b2_passive_reporting",
    type: "sentence_combining",
    prompt: { en: "Combine the facts into one objective passive sentence.", uk: "Об’єднайте факти в одне об’єктивне пасивне речення." },
    sourceSentences: ["The smoke test detected a regression.", "The regression affected checkout."],
    answers: ["A checkout regression was detected during the smoke test.", "A regression affecting checkout was detected during the smoke test."],
    hint: { en: "Make regression the subject and use was detected.", uk: "Зробіть regression підметом і використайте was detected." },
    explanation: { en: "The passive form focuses the report on the defect and detection stage.", uk: "Пасивна форма фокусує звіт на дефекті та етапі його виявлення." },
  },
  {
    id: "b2_passive_combine_02",
    topicId: "b2_passive_reporting",
    type: "sentence_combining",
    prompt: { en: "Combine the actions using two coordinated passive forms.", uk: "Об’єднайте дії двома узгодженими пасивними формами." },
    sourceSentences: ["The team updated the runbook.", "The team shared it with support."],
    answers: ["The runbook was updated and shared with support."],
    hint: { en: "Use one subject and was + two past participles.", uk: "Використайте один підмет і was + дві форми V3." },
    explanation: { en: "The shared auxiliary was applies to both updated and shared.", uk: "Спільне допоміжне was стосується і updated, і shared." },
  },
  {
    id: "b2_passive_combine_03",
    topicId: "b2_passive_reporting",
    type: "sentence_combining",
    prompt: { en: "Combine the completed fix and its present result.", uk: "Об’єднайте завершене виправлення та його поточний результат." },
    sourceSentences: ["Engineers resolved the authentication failure.", "Users can sign in again."],
    answers: ["The authentication failure has been resolved, so users can sign in again."],
    hint: { en: "Use has been resolved, then add the result with so.", uk: "Використайте has been resolved, а потім додайте результат через so." },
    explanation: { en: "Present Perfect passive connects the fix with restored access now.", uk: "Present Perfect Passive пов’язує виправлення з відновленим доступом зараз." },
  },
  {
    id: "b2_link_combine_01",
    topicId: "b2_complex_ideas",
    type: "sentence_combining",
    prompt: { en: "Combine the ideas with “although”.", uk: "Об’єднайте думки за допомогою “although”." },
    sourceSentences: ["The deadline was tight.", "The team maintained full test coverage."],
    answers: ["Although the deadline was tight, the team maintained full test coverage.", "The team maintained full test coverage although the deadline was tight."],
    hint: { en: "Although must introduce a complete clause.", uk: "Although має вводити повне підрядне речення." },
    explanation: { en: "Although clearly frames the deadline as a concession.", uk: "Although чітко подає стислий дедлайн як обставину поступки." },
  },
  {
    id: "b2_link_combine_02",
    topicId: "b2_complex_ideas",
    type: "sentence_combining",
    prompt: { en: "Combine the ideas with “despite”.", uk: "Об’єднайте думки за допомогою “despite”." },
    sourceSentences: ["The logs were limited.", "We identified the root cause."],
    answers: ["Despite the limited logs, we identified the root cause.", "We identified the root cause despite the limited logs."],
    hint: { en: "Turn the first clause into the noun phrase the limited logs.", uk: "Перетворіть перше речення на іменникову групу the limited logs." },
    explanation: { en: "Despite takes a noun phrase, not a finite clause.", uk: "Despite вимагає іменникової групи, а не повного особового речення." },
  },
  {
    id: "b2_link_combine_03",
    topicId: "b2_complex_ideas",
    type: "sentence_combining",
    prompt: { en: "Contrast the two systems with “whereas”.", uk: "Протиставте дві системи за допомогою “whereas”." },
    sourceSentences: ["The web flow is stable.", "The mobile flow still fails intermittently."],
    answers: ["The web flow is stable, whereas the mobile flow still fails intermittently."],
    hint: { en: "Put whereas between the two contrasting clauses.", uk: "Поставте whereas між двома контрастними реченнями." },
    explanation: { en: "Whereas creates a direct, balanced comparison.", uk: "Whereas створює пряме й збалансоване порівняння." },
  },
  {
    id: "c1_hedge_combine_01",
    topicId: "c1_hedging_diplomacy",
    type: "sentence_combining",
    prompt: { en: "Turn the direct criticism into a hedged observation.", uk: "Перетворіть пряму критику на пом’якшене спостереження." },
    sourceSentences: ["The estimate excludes migration effort.", "This is a concern."],
    answers: ["It seems that the estimate excludes the migration effort, which is a concern."],
    hint: { en: "Start with It seems that and connect the concern with which.", uk: "Почніть з It seems that і приєднайте занепокоєння через which." },
    explanation: { en: "The hedge keeps the concern precise without assigning blame.", uk: "Пом’якшення зберігає точність занепокоєння без пошуку винних." },
  },
  {
    id: "c1_hedge_combine_02",
    topicId: "c1_hedging_diplomacy",
    type: "sentence_combining",
    prompt: { en: "Present the possible risk without claiming certainty.", uk: "Подайте можливий ризик без категоричного твердження." },
    sourceSentences: ["We take this shortcut.", "It creates maintenance cost later."],
    answers: ["Taking this shortcut might create additional maintenance cost later.", "This shortcut might create additional maintenance cost later."],
    hint: { en: "Use might before create.", uk: "Використайте might перед create." },
    explanation: { en: "Might marks the consequence as plausible rather than guaranteed.", uk: "Might позначає наслідок як імовірний, а не гарантований." },
  },
  {
    id: "c1_hedge_combine_03",
    topicId: "c1_hedging_diplomacy",
    type: "sentence_combining",
    prompt: { en: "Combine the concern and recommendation diplomatically.", uk: "Дипломатично об’єднайте занепокоєння та рекомендацію." },
    sourceSentences: ["The assumption may be outdated.", "Validate it with production data."],
    answers: ["The assumption may be outdated, so I would suggest validating it with production data."],
    hint: { en: "Keep may and soften the recommendation with I would suggest.", uk: "Збережіть may і пом’якшіть рекомендацію через I would suggest." },
    explanation: { en: "Two hedges make both the diagnosis and proposed action collaborative.", uk: "Два засоби пом’якшення роблять і оцінку, і запропоновану дію партнерськими." },
  },
  {
    id: "c1_inv_combine_01",
    topicId: "c1_inversion_emphasis",
    type: "sentence_combining",
    prompt: { en: "Combine the ideas using “Not only … but also”.", uk: "Об’єднайте думки через “Not only … but also”." },
    sourceSentences: ["We fixed the defect.", "We added a regression test."],
    answers: ["Not only did we fix the defect, but we also added a regression test."],
    hint: { en: "After Not only, use did + subject + base verb.", uk: "Після Not only використайте did + підмет + базова форма дієслова." },
    explanation: { en: "Inversion emphasizes that the team achieved both outcomes.", uk: "Інверсія підкреслює, що команда досягла обох результатів." },
  },
  {
    id: "c1_inv_combine_02",
    topicId: "c1_inversion_emphasis",
    type: "sentence_combining",
    prompt: { en: "Emphasize the sequence using “Only after”.", uk: "Підкресліть послідовність через “Only after”." },
    sourceSentences: ["We reproduced the issue.", "Then we understood its impact."],
    answers: ["Only after we reproduced the issue did we understand its impact."],
    hint: { en: "Invert did and the subject in the main clause.", uk: "Зробіть інверсію did і підмета в головній частині." },
    explanation: { en: "Only after highlights the reproduction as a necessary prior step.", uk: "Only after підкреслює відтворення як необхідний попередній крок." },
  },
  {
    id: "c1_inv_combine_03",
    topicId: "c1_inversion_emphasis",
    type: "sentence_combining",
    prompt: { en: "Express the unusual event using “Rarely”.", uk: "Передайте незвичну подію за допомогою “Rarely”." },
    sourceSentences: ["We encounter this race condition.", "It happens very rarely in staging."],
    answers: ["Rarely do we encounter this race condition in staging."],
    hint: { en: "Begin with Rarely do we encounter.", uk: "Почніть з Rarely do we encounter." },
    explanation: { en: "Initial rarely requires auxiliary-subject inversion.", uk: "Rarely на початку речення вимагає інверсії допоміжного дієслова й підмета." },
  },
];

export const advancedProofreaderExercises: GrammarProofreaderExercise[] = [
  {
    id: "b2_passive_proof_01",
    topicId: "b2_passive_reporting",
    type: "proofreader",
    prompt: { en: "Select and correct the passive-form error.", uk: "Виберіть і виправте помилку в пасивній формі." },
    segments: ["The checkout regression ", "was detect", " during the smoke test."],
    errorSegmentIndex: 1,
    answers: ["was detected"],
    hint: { en: "The passive needs the past participle detected.", uk: "Пасивна форма вимагає дієприкметника detected." },
    explanation: { en: "Use was detected: be + V3.", uk: "Використайте was detected: be + V3." },
  },
  {
    id: "b2_passive_proof_02",
    topicId: "b2_passive_reporting",
    type: "proofreader",
    prompt: { en: "Select and correct the agreement error.", uk: "Виберіть і виправте помилку узгодження." },
    segments: ["All deployment instructions ", "was updated", " after the retrospective."],
    errorSegmentIndex: 1,
    answers: ["were updated"],
    hint: { en: "Instructions is plural.", uk: "Instructions — множина." },
    explanation: { en: "A plural passive subject takes were.", uk: "Підмет у множині в пасивному стані вимагає were." },
  },
  {
    id: "b2_passive_proof_03",
    topicId: "b2_passive_reporting",
    type: "proofreader",
    prompt: { en: "Select and correct the incomplete perfect passive.", uk: "Виберіть і виправте неповну форму Perfect Passive." },
    segments: ["The authentication failure ", "has resolved", ", and users can sign in again."],
    errorSegmentIndex: 1,
    answers: ["has been resolved"],
    hint: { en: "Present Perfect passive needs been.", uk: "Present Perfect Passive потребує been." },
    explanation: { en: "The complete form is has been resolved.", uk: "Повна форма — has been resolved." },
  },
  {
    id: "b2_link_proof_01",
    topicId: "b2_complex_ideas",
    type: "proofreader",
    prompt: { en: "Select and correct the linker error.", uk: "Виберіть і виправте помилку у сполучнику." },
    segments: ["Despite ", "the deadline was tight", ", the team maintained full coverage."],
    errorSegmentIndex: 1,
    answers: ["the tight deadline"],
    hint: { en: "After despite, use a noun phrase.", uk: "Після despite використовуйте іменникову групу." },
    explanation: { en: "Despite the tight deadline is grammatical; a full clause would require although.", uk: "Despite the tight deadline — правильна конструкція; повне речення вимагало б although." },
  },
  {
    id: "b2_link_proof_02",
    topicId: "b2_complex_ideas",
    type: "proofreader",
    prompt: { en: "Select and correct the doubled contrast marker.", uk: "Виберіть і виправте подвійний маркер контрасту." },
    segments: ["Although the logs were limited, ", "but we identified", " the root cause."],
    errorSegmentIndex: 1,
    answers: ["we identified"],
    hint: { en: "Do not use but in the main clause after although.", uk: "Не використовуйте but у головній частині після although." },
    explanation: { en: "Although already marks the contrast, so but is redundant.", uk: "Although уже позначає контраст, тому but зайве." },
  },
  {
    id: "b2_link_proof_03",
    topicId: "b2_complex_ideas",
    type: "proofreader",
    prompt: { en: "Select and correct the structure after “despite”.", uk: "Виберіть і виправте структуру після “despite”." },
    segments: ["We completed the release ", "despite we had", " limited time."],
    errorSegmentIndex: 1,
    answers: ["despite having", "although we had"],
    hint: { en: "Use despite + V-ing, or replace despite with although.", uk: "Використайте despite + V-ing або замініть despite на although." },
    explanation: { en: "Despite having and although we had are both valid structures.", uk: "Despite having і although we had — обидві правильні структури." },
  },
  {
    id: "c1_hedge_proof_01",
    topicId: "c1_hedging_diplomacy",
    type: "proofreader",
    prompt: { en: "Select and soften the overly categorical fragment.", uk: "Виберіть і пом’якшіть надто категоричний фрагмент." },
    segments: ["Based on the current data, ", "this approach will fail", " under peak load."],
    errorSegmentIndex: 1,
    answers: ["this approach might fail", "this approach may fail", "this approach could fail"],
    hint: { en: "Replace certainty with a possibility modal.", uk: "Замініть категоричність модальним дієсловом можливості." },
    explanation: { en: "A possibility modal aligns the claim with limited evidence.", uk: "Модальне дієслово можливості узгоджує твердження з обмеженими доказами." },
  },
  {
    id: "c1_hedge_proof_02",
    topicId: "c1_hedging_diplomacy",
    type: "proofreader",
    prompt: { en: "Select and rewrite the confrontational recommendation.", uk: "Виберіть і перепишіть конфронтаційну рекомендацію." },
    segments: ["Given the uncertainty, ", "you must validate this", " with production data."],
    errorSegmentIndex: 1,
    answers: ["I would suggest validating this", "we might want to validate this"],
    hint: { en: "Use I would suggest or we might want to.", uk: "Використайте I would suggest або we might want to." },
    explanation: { en: "A collaborative recommendation invites discussion without weakening the action.", uk: "Партнерська рекомендація запрошує до обговорення, не послаблюючи потрібну дію." },
  },
  {
    id: "c1_hedge_proof_03",
    topicId: "c1_hedging_diplomacy",
    type: "proofreader",
    prompt: { en: "Select and correct the verb after the modal.", uk: "Виберіть і виправте форму дієслова після модального." },
    segments: ["The shortcut ", "might creates", " additional maintenance cost."],
    errorSegmentIndex: 1,
    answers: ["might create"],
    hint: { en: "A modal is followed by the base verb.", uk: "Після модального дієслова стоїть базова форма." },
    explanation: { en: "Use might create, never might creates.", uk: "Правильно might create, а не might creates." },
  },
  {
    id: "c1_inv_proof_01",
    topicId: "c1_inversion_emphasis",
    type: "proofreader",
    prompt: { en: "Select and correct the missing inversion.", uk: "Виберіть і виправте відсутню інверсію." },
    segments: ["Rarely ", "we encounter", " this race condition in staging."],
    errorSegmentIndex: 1,
    answers: ["do we encounter"],
    hint: { en: "Place do before the subject after rarely.", uk: "Поставте do перед підметом після rarely." },
    explanation: { en: "Initial rarely triggers auxiliary-subject inversion.", uk: "Rarely на початку речення спричиняє інверсію допоміжного дієслова й підмета." },
  },
  {
    id: "c1_inv_proof_02",
    topicId: "c1_inversion_emphasis",
    type: "proofreader",
    prompt: { en: "Select and correct the verb after “did”.", uk: "Виберіть і виправте дієслово після “did”." },
    segments: ["Not only did we ", "fixed the defect", ", but we also added a regression test."],
    errorSegmentIndex: 1,
    answers: ["fix the defect"],
    hint: { en: "After did, use the base verb fix.", uk: "Після did використовуйте базову форму fix." },
    explanation: { en: "The auxiliary did carries the past tense, so the main verb stays in its base form.", uk: "Допоміжне did передає минулий час, тому основне дієслово лишається в базовій формі." },
  },
  {
    id: "c1_inv_proof_03",
    topicId: "c1_inversion_emphasis",
    type: "proofreader",
    prompt: { en: "Select and correct the main-clause inversion.", uk: "Виберіть і виправте інверсію в головній частині." },
    segments: ["Only after we reproduced the issue ", "we understood", " its actual impact."],
    errorSegmentIndex: 1,
    answers: ["did we understand"],
    hint: { en: "Use did + subject + base verb in the main clause.", uk: "У головній частині використайте did + підмет + базова форма." },
    explanation: { en: "Only after at the front requires inversion in the following main clause.", uk: "Only after на початку вимагає інверсії в наступній головній частині." },
  },
];

type AdvancedTopicId =
  | "b2_passive_reporting"
  | "b2_complex_ideas"
  | "c1_hedging_diplomacy"
  | "c1_inversion_emphasis";

type GapSeed = {
  id: string;
  before: string;
  after: string;
  answers: string[];
};

type CombiningSeed = {
  id: string;
  sourceSentences: string[];
  answers: string[];
};

type ProofSeed = {
  id: string;
  segments: string[];
  answers: string[];
};

const practiceCopy: Record<AdvancedTopicId, {
  gapPrompt: { en: string; uk: string };
  combinePrompt: { en: string; uk: string };
  proofPrompt: { en: string; uk: string };
  hint: { en: string; uk: string };
  explanation: { en: string; uk: string };
}> = {
  b2_passive_reporting: {
    gapPrompt: { en: "Complete the technical update with the correct passive form.", uk: "Доповніть технічне оновлення правильною пасивною формою." },
    combinePrompt: { en: "Combine the facts into one concise, objective report.", uk: "Об’єднайте факти в один стислий об’єктивний звіт." },
    proofPrompt: { en: "Select and correct the passive-form error.", uk: "Виберіть і виправте помилку в пасивній формі." },
    hint: { en: "Match the form of be to the time and subject, then use V3.", uk: "Узгодьте форму be з часом і підметом, а потім використайте V3." },
    explanation: { en: "A well-formed passive keeps the report focused on the system, action, or result.", uk: "Правильний пасив зберігає фокус звіту на системі, дії або результаті." },
  },
  b2_complex_ideas: {
    gapPrompt: { en: "Complete the workplace argument with the most precise linker.", uk: "Доповніть робочий аргумент найточнішим сполучником." },
    combinePrompt: { en: "Combine the ideas and make their logical relationship explicit.", uk: "Об’єднайте думки й чітко передайте логічний зв’язок між ними." },
    proofPrompt: { en: "Select and correct the linking error.", uk: "Виберіть і виправте помилку в засобі зв’язку." },
    hint: { en: "Check whether the linker needs a clause, noun phrase, or separate sentence.", uk: "Перевірте, чи сполучник вимагає речення, іменникової групи або окремого речення." },
    explanation: { en: "The corrected linker makes contrast, cause, or consequence unambiguous.", uk: "Виправлений сполучник однозначно передає контраст, причину або наслідок." },
  },
  c1_hedging_diplomacy: {
    gapPrompt: { en: "Complete the statement with a precise diplomatic hedge.", uk: "Доповніть твердження точним дипломатичним пом’якшенням." },
    combinePrompt: { en: "Combine the concern and evidence without sounding categorical.", uk: "Об’єднайте занепокоєння й докази без надмірної категоричності." },
    proofPrompt: { en: "Select and rewrite the unnecessarily categorical fragment.", uk: "Виберіть і перепишіть надмірно категоричний фрагмент." },
    hint: { en: "Match the strength of the claim to the available evidence.", uk: "Узгодьте силу твердження з наявними доказами." },
    explanation: { en: "The revised wording stays actionable while leaving room for evidence and discussion.", uk: "Виправлене формулювання лишається дієвим, але залишає місце для доказів і дискусії." },
  },
  c1_inversion_emphasis: {
    gapPrompt: { en: "Complete the formal inversion with the correct auxiliary.", uk: "Доповніть формальну інверсію правильним допоміжним дієсловом." },
    combinePrompt: { en: "Combine the events using formal inversion for emphasis.", uk: "Об’єднайте події, використовуючи формальну інверсію для підсилення." },
    proofPrompt: { en: "Select and correct the inversion error.", uk: "Виберіть і виправте помилку в інверсії." },
    hint: { en: "After the initial negative or restrictive phrase, place the auxiliary before the subject.", uk: "Після початкової заперечної або обмежувальної фрази поставте допоміжне дієслово перед підметом." },
    explanation: { en: "Auxiliary-subject inversion creates accurate formal emphasis without changing the meaning.", uk: "Інверсія допоміжного дієслова й підмета створює точне формальне підсилення без зміни змісту." },
  },
};

const gapAdditions: Record<AdvancedTopicId, GapSeed[]> = {
  b2_passive_reporting: [
    { id: "b2_passive_gap_04", before: "The payment queue", after: "continuously by the operations team.", answers: ["is monitored"] },
    { id: "b2_passive_gap_05", before: "The rollback plan", after: "at tomorrow's readiness review.", answers: ["will be reviewed"] },
    { id: "b2_passive_gap_06", before: "Every configuration change", after: "before the audit began.", answers: ["had been documented"] },
    { id: "b2_passive_gap_07", before: "Customer identifiers", after: "both in transit and at rest.", answers: ["must be encrypted"] },
    { id: "b2_passive_gap_08", before: "The intermittent timeout", after: "by the platform team now.", answers: ["is being investigated"] },
    { id: "b2_passive_gap_09", before: "The migration script", after: "against a production-sized dataset before release.", answers: ["should have been tested"] },
    { id: "b2_passive_gap_10", before: "A new gateway version", after: "when the alert was triggered.", answers: ["was being deployed"] },
  ],
  b2_complex_ideas: [
    { id: "b2_link_gap_04", before: "The API contract changed;", after: ", the mobile release was postponed.", answers: ["therefore", "consequently"] },
    { id: "b2_link_gap_05", before: "The fix passed regression testing.", after: ", we kept the feature flag disabled overnight.", answers: ["However"] },
    { id: "b2_link_gap_06", before: "The backend processes requests synchronously,", after: "the worker handles notifications asynchronously.", answers: ["whereas", "while"] },
    { id: "b2_link_gap_07", before: "", after: "having limited telemetry, the team isolated the faulty dependency.", answers: ["Despite"] },
    { id: "b2_link_gap_08", before: "", after: "the prototype met the functional requirements, it was not ready to scale.", answers: ["Although", "Even though"] },
    { id: "b2_link_gap_09", before: "The cache key was inconsistent.", after: ", users received stale permissions.", answers: ["As a result", "Consequently"] },
    { id: "b2_link_gap_10", before: "The release can proceed", after: "the final security review is completed.", answers: ["provided that", "as long as"] },
  ],
  c1_hedging_diplomacy: [
    { id: "c1_hedge_gap_04", before: "It", after: "that the current sample may be too small to support that conclusion.", answers: ["appears", "seems"] },
    { id: "c1_hedge_gap_05", before: "The proposed retry policy", after: "increase load during a regional outage.", answers: ["could", "might", "may"] },
    { id: "c1_hedge_gap_06", before: "I", after: "reviewing the assumption with the security team before approval.", answers: ["would recommend", "would suggest"] },
    { id: "c1_hedge_gap_07", before: "This metric", after: "to understate failures caused by client-side timeouts.", answers: ["tends", "appears"] },
    { id: "c1_hedge_gap_08", before: "", after: ", the current plan prioritizes delivery speed over operational resilience.", answers: ["Arguably"] },
    { id: "c1_hedge_gap_09", before: "It", after: "that the dependency can meet the proposed latency target without caching.", answers: ["seems unlikely", "appears unlikely"] },
    { id: "c1_hedge_gap_10", before: "The dashboard", after: "reflect the full impact on users in low-connectivity regions.", answers: ["may not fully", "might not fully"] },
  ],
  c1_inversion_emphasis: [
    { id: "c1_inv_gap_04", before: "Never", after: "we observed this level of queue saturation before the migration.", answers: ["had"] },
    { id: "c1_inv_gap_05", before: "Under no circumstances", after: "customer tokens be written to application logs.", answers: ["should", "must"] },
    { id: "c1_inv_gap_06", before: "Scarcely", after: "the deployment completed when the first timeout alert fired.", answers: ["had"] },
    { id: "c1_inv_gap_07", before: "Only then", after: "the team recognize the configuration drift.", answers: ["did"] },
    { id: "c1_inv_gap_08", before: "Not until the audit ended", after: "we discover the missing retention policy.", answers: ["did"] },
    { id: "c1_inv_gap_09", before: "Little", after: "the team know that the certificate would expire that evening.", answers: ["did"] },
    { id: "c1_inv_gap_10", before: "No sooner", after: "we restored the primary region than the replica began lagging.", answers: ["had"] },
  ],
};

const combiningAdditions: Record<AdvancedTopicId, CombiningSeed[]> = {
  b2_passive_reporting: [
    { id: "b2_passive_combine_04", sourceSentences: ["Operations monitors the payment queue.", "They monitor it continuously."], answers: ["The payment queue is monitored continuously by operations."] },
    { id: "b2_passive_combine_05", sourceSentences: ["The board will review the rollback plan tomorrow.", "The review is part of release readiness."], answers: ["The rollback plan will be reviewed tomorrow as part of release readiness."] },
    { id: "b2_passive_combine_06", sourceSentences: ["The team documented every change.", "The audit started afterwards."], answers: ["Every change had been documented before the audit started."] },
    { id: "b2_passive_combine_07", sourceSentences: ["We must encrypt customer identifiers.", "This applies in transit and at rest."], answers: ["Customer identifiers must be encrypted both in transit and at rest."] },
    { id: "b2_passive_combine_08", sourceSentences: ["The platform team is investigating the timeout.", "The timeout is intermittent."], answers: ["The intermittent timeout is being investigated by the platform team."] },
    { id: "b2_passive_combine_09", sourceSentences: ["Nobody tested the script at production scale.", "The omission increased migration risk."], answers: ["The script should have been tested at production scale to reduce migration risk."] },
    { id: "b2_passive_combine_10", sourceSentences: ["Engineers were deploying the gateway.", "An alert interrupted the deployment."], answers: ["A new gateway version was being deployed when the alert was triggered."] },
  ],
  b2_complex_ideas: [
    { id: "b2_link_combine_04", sourceSentences: ["The API contract changed.", "The mobile release was postponed."], answers: ["The API contract changed; therefore, the mobile release was postponed."] },
    { id: "b2_link_combine_05", sourceSentences: ["The fix passed regression testing.", "We kept the feature flag disabled overnight."], answers: ["Although the fix passed regression testing, we kept the feature flag disabled overnight."] },
    { id: "b2_link_combine_06", sourceSentences: ["The backend is synchronous.", "The notification worker is asynchronous."], answers: ["The backend processes requests synchronously, whereas the notification worker operates asynchronously."] },
    { id: "b2_link_combine_07", sourceSentences: ["Telemetry was limited.", "The team isolated the faulty dependency."], answers: ["Despite having limited telemetry, the team isolated the faulty dependency."] },
    { id: "b2_link_combine_08", sourceSentences: ["The prototype met the requirements.", "It was not ready to scale."], answers: ["Although the prototype met the requirements, it was not ready to scale."] },
    { id: "b2_link_combine_09", sourceSentences: ["The cache key was inconsistent.", "Users received stale permissions."], answers: ["The cache key was inconsistent; as a result, users received stale permissions."] },
    { id: "b2_link_combine_10", sourceSentences: ["The security review must be completed.", "Then the release can proceed."], answers: ["The release can proceed provided that the security review is completed."] },
  ],
  c1_hedging_diplomacy: [
    { id: "c1_hedge_combine_04", sourceSentences: ["The sample is small.", "The conclusion may not be reliable."], answers: ["It appears that the sample may be too small to support a reliable conclusion."] },
    { id: "c1_hedge_combine_05", sourceSentences: ["The retry policy increases load.", "This may happen during a regional outage."], answers: ["The proposed retry policy could increase load during a regional outage."] },
    { id: "c1_hedge_combine_06", sourceSentences: ["Review the assumption.", "Ask the security team before approval."], answers: ["I would suggest reviewing the assumption with the security team before approval."] },
    { id: "c1_hedge_combine_07", sourceSentences: ["The metric excludes client timeouts.", "It may understate failures."], answers: ["The metric appears to understate failures because it excludes client-side timeouts."] },
    { id: "c1_hedge_combine_08", sourceSentences: ["The plan favors delivery speed.", "Operational resilience receives less attention."], answers: ["Arguably, the plan prioritizes delivery speed over operational resilience."] },
    { id: "c1_hedge_combine_09", sourceSentences: ["The dependency has no caching.", "The latency target may be unrealistic."], answers: ["It seems unlikely that the dependency can meet the latency target without caching."] },
    { id: "c1_hedge_combine_10", sourceSentences: ["The dashboard covers server errors.", "It excludes low-connectivity user impact."], answers: ["The dashboard may not fully reflect user impact because it excludes low-connectivity scenarios."] },
  ],
  c1_inversion_emphasis: [
    { id: "c1_inv_combine_04", sourceSentences: ["We had never observed this saturation.", "It appeared after the migration."], answers: ["Never had we observed this level of saturation before the migration."] },
    { id: "c1_inv_combine_05", sourceSentences: ["Customer tokens must not be logged.", "There are no exceptions."], answers: ["Under no circumstances should customer tokens be written to application logs."] },
    { id: "c1_inv_combine_06", sourceSentences: ["The deployment completed.", "Immediately, the first alert fired."], answers: ["Scarcely had the deployment completed when the first alert fired."] },
    { id: "c1_inv_combine_07", sourceSentences: ["The team compared both manifests.", "Then they recognized the drift."], answers: ["Only then did the team recognize the configuration drift."] },
    { id: "c1_inv_combine_08", sourceSentences: ["The audit ended.", "We then discovered the missing policy."], answers: ["Not until the audit ended did we discover the missing retention policy."] },
    { id: "c1_inv_combine_09", sourceSentences: ["The team did not know about the expiry.", "The certificate expired that evening."], answers: ["Little did the team know that the certificate would expire that evening."] },
    { id: "c1_inv_combine_10", sourceSentences: ["We restored the primary region.", "Immediately, the replica began lagging."], answers: ["No sooner had we restored the primary region than the replica began lagging."] },
  ],
};

const proofAdditions: Record<AdvancedTopicId, ProofSeed[]> = {
  b2_passive_reporting: [
    { id: "b2_passive_proof_04", segments: ["The payment queue ", "is monitor", " continuously by operations."], answers: ["is monitored"] },
    { id: "b2_passive_proof_05", segments: ["The rollback plan ", "will reviewed", " tomorrow morning."], answers: ["will be reviewed"] },
    { id: "b2_passive_proof_06", segments: ["Every change ", "had documented", " before the audit began."], answers: ["had been documented"] },
    { id: "b2_passive_proof_07", segments: ["Customer identifiers ", "must encrypted", " in transit and at rest."], answers: ["must be encrypted"] },
    { id: "b2_passive_proof_08", segments: ["The timeout ", "is been investigated", " by the platform team."], answers: ["is being investigated"] },
    { id: "b2_passive_proof_09", segments: ["The migration script ", "should have tested", " at production scale."], answers: ["should have been tested"] },
    { id: "b2_passive_proof_10", segments: ["A gateway version ", "was been deployed", " when the alert fired."], answers: ["was being deployed"] },
  ],
  b2_complex_ideas: [
    { id: "b2_link_proof_04", segments: ["The API contract changed; ", "although", ", the mobile release was postponed."], answers: ["therefore", "consequently"] },
    { id: "b2_link_proof_05", segments: ["The fix passed regression testing. ", "Therefore", ", we kept the flag disabled overnight."], answers: ["However"] },
    { id: "b2_link_proof_06", segments: ["The backend is synchronous, ", "despite", " the worker is asynchronous."], answers: ["whereas", "while"] },
    { id: "b2_link_proof_07", segments: ["Despite ", "the telemetry was limited", ", the team isolated the dependency."], answers: ["having limited telemetry", "the limited telemetry"] },
    { id: "b2_link_proof_08", segments: ["Although the prototype met the requirements, ", "however it was", " not ready to scale."], answers: ["it was"] },
    { id: "b2_link_proof_09", segments: ["The cache key was inconsistent. ", "Because", ", users received stale permissions."], answers: ["As a result", "Consequently"] },
    { id: "b2_link_proof_10", segments: ["The release can proceed ", "despite", " the security review is completed."], answers: ["provided that", "as long as"] },
  ],
  c1_hedging_diplomacy: [
    { id: "c1_hedge_proof_04", segments: ["Given the small sample, ", "this conclusion is definitely wrong", "."], answers: ["this conclusion may not be reliable", "the conclusion might be premature"] },
    { id: "c1_hedge_proof_05", segments: ["The proposed retry policy ", "will certainly overload", " the region."], answers: ["could overload", "might overload", "may overload"] },
    { id: "c1_hedge_proof_06", segments: ["Before approval, ", "review this assumption", " with the security team."], answers: ["I would suggest reviewing this assumption", "we might want to review this assumption"] },
    { id: "c1_hedge_proof_07", segments: ["The metric ", "always understates", " client-side failures."], answers: ["appears to understate", "may understate", "might understate"] },
    { id: "c1_hedge_proof_08", segments: ["The plan ", "obviously ignores", " operational resilience."], answers: ["arguably gives less priority to", "appears to give less priority to"] },
    { id: "c1_hedge_proof_09", segments: ["The dependency ", "cannot possibly meet", " the target without caching."], answers: ["seems unlikely to meet", "may struggle to meet"] },
    { id: "c1_hedge_proof_10", segments: ["The dashboard ", "completely proves", " that users are unaffected."], answers: ["may not fully demonstrate", "does not necessarily show"] },
  ],
  c1_inversion_emphasis: [
    { id: "c1_inv_proof_04", segments: ["Never ", "we had observed", " this saturation before the migration."], answers: ["had we observed"] },
    { id: "c1_inv_proof_05", segments: ["Under no circumstances ", "customer tokens should be", " written to logs."], answers: ["should customer tokens be"] },
    { id: "c1_inv_proof_06", segments: ["Scarcely ", "the deployment had completed", " when the alert fired."], answers: ["had the deployment completed"] },
    { id: "c1_inv_proof_07", segments: ["Only then ", "the team did recognize", " the configuration drift."], answers: ["did the team recognize"] },
    { id: "c1_inv_proof_08", segments: ["Not until the audit ended ", "we did discover", " the missing policy."], answers: ["did we discover"] },
    { id: "c1_inv_proof_09", segments: ["Little ", "the team knew", " that the certificate would expire."], answers: ["did the team know"] },
    { id: "c1_inv_proof_10", segments: ["No sooner ", "we had restored", " the primary region than the replica lagged."], answers: ["had we restored"] },
  ],
};

for (const [topicId, seeds] of Object.entries(gapAdditions) as Array<[AdvancedTopicId, GapSeed[]]>) {
  const topic = advancedTopics.find((item) => item.id === topicId);
  if (!topic) continue;
  const copy = practiceCopy[topicId];
  const exercises: GrammarGapFillExercise[] = seeds.map((seed) => ({
    id: seed.id,
    type: "gap_fill",
    prompt: copy.gapPrompt,
    sentenceBefore: seed.before,
    sentenceAfter: seed.after,
    answers: seed.answers,
    hint: copy.hint,
    explanation: copy.explanation,
  }));
  topic.exercises.push(...exercises);
}

for (const [topicId, seeds] of Object.entries(combiningAdditions) as Array<[AdvancedTopicId, CombiningSeed[]]>) {
  const copy = practiceCopy[topicId];
  advancedSentenceCombiningExercises.push(...seeds.map((seed) => ({
    id: seed.id,
    topicId,
    type: "sentence_combining" as const,
    prompt: copy.combinePrompt,
    sourceSentences: seed.sourceSentences,
    answers: seed.answers,
    hint: copy.hint,
    explanation: copy.explanation,
  })));
}

for (const [topicId, seeds] of Object.entries(proofAdditions) as Array<[AdvancedTopicId, ProofSeed[]]>) {
  const copy = practiceCopy[topicId];
  advancedProofreaderExercises.push(...seeds.map((seed) => ({
    id: seed.id,
    topicId,
    type: "proofreader" as const,
    prompt: copy.proofPrompt,
    segments: seed.segments,
    errorSegmentIndex: 1,
    answers: seed.answers,
    hint: copy.hint,
    explanation: copy.explanation,
  })));
}
