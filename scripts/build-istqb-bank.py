import json
import html
import re
from pathlib import Path

from pypdf import PdfReader

DOWNLOADS = Path('/Users/admin/Downloads')
OUT = Path('/Users/admin/Documents/Codex/Job search/src/features/istqb/data/questions.json')

FILES = {
    'A': ('ISTQB CTFL 4.0 - Sample Exam  set A _v1.7-1.0 UKR.pdf', 'ISTQB CTFL 4.0 - Sample Exam  Answers Set A v1.7-1.0 UKR.pdf', '1.7'),
    'B': ('ISTQB_CTFL_v4.0_Sample-Exam-B-Questions_v1.7_UA.pdf', 'ISTQB_CTFL_v4.0_Sample-Exam-B-Answers_v1.7_UA.pdf', '1.7'),
    'C': ('ISTQB_CTFL_v4.0_Sample-Exam-C-Questions_v1.6 - UA.pdf', 'ISTQB_CTFL_v4.0_Sample-Exam-C-Answers_v1.6-UA.pdf', '1.6'),
    'D': ('ISTQB_CTFL_v4.0_Sample-Exam-D-Questions_v1.5 -UA.pdf', 'ISTQB_CTFL_v4.0_Sample-Exam-D-Answers_v1.5-UA.pdf', '1.5'),
}

HEADING = re.compile(r'(?m)^\s*Питання\s+(?:№|#)\s*([A-Za-zА-Яа-я]?\d+)\s*\(1 бал\)')
OPTION = re.compile(r'(?m)^\s*([a-eA-Е])\)\s+')
ANSWER = re.compile(r'(?m)^\s*([A-Za-zА-Яа-я]?\d+)\s+([a-eA-Е](?:\s*,\s*[a-eA-Е])?)\s+FL-[\d.]+\s+K\d\s+1(?:\s|$)')
LABELS = {'а': 'a', 'б': 'b', 'в': 'c', 'г': 'd', 'д': 'e'}
ANSWER_ANY = re.compile(r'(?<![\w])([A-Za-zА-Яа-я]?\d+)\s+([a-eА-Е](?:\s*,\s*[a-eА-Е])?)\s+FL-[\d.]+\s+K\d\s+1(?:\s|$)')


def pdf_text(path: Path) -> str:
    return '\n'.join((page.extract_text() or '') for page in PdfReader(str(path)).pages)


def clean(value: str) -> str:
    value = html.unescape(value).replace('\r', '')
    value = re.sub(r'©\s*International\s+Software\s+Testing\s+Qualifications\s+Board.*?(?=Зразковий\s+іспит)', '', value, flags=re.I | re.S)
    value = re.sub(r'Зразковий\s+іспит\s*[–-]\s*питання', '', value, flags=re.I)
    value = re.sub(r'Сертифікований\s+тестувальник,?\s*базовий\s+рівень\.?\s*Збірник\s+зразків\s+іспитів,?\s*набір\s+[A-DА-Я]\s*', '', value, flags=re.I)
    value = re.sub(r'Виконання\s+1\s+Виконання\s+2\s+Виконання\s+3', 'Виконання 1\nВиконання 2\nВиконання 3', value)
    lines = [re.sub(r'[ \t]+', ' ', line).strip() for line in value.split('\n')]
    output = []
    for line in lines:
        if not line:
            if output and output[-1] != '':
                output.append('')
            continue
        is_structured = bool(re.match(r'^(?:Виконання\s+\d+|TC\d+\b|AC\d+\b|Тести\s+повторюються|Які\s+з\s+наведених|[ivx]+\.|\d+\.)', line, flags=re.I))
        if not output or output[-1] == '' or is_structured:
            output.append(line)
        else:
            output[-1] = f'{output[-1]} {line}'
    result = '\n'.join(output).strip()
    return re.sub(r'[ \t]+([,.;:!?])', r'\1', result)


def parse_questions(text: str):
    matches = list(HEADING.finditer(text))
    result = []
    seen = set()
    for index, match in enumerate(matches):
        number = match.group(1).upper()
        if number in seen:
            continue
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        block = text[match.end():end]
        block = re.sub(r'Версія .*?Сторінка .*?\n', '\n', block, flags=re.S)
        options = list(OPTION.finditer(block))
        if len(options) < 2:
            continue
        prompt = clean(block[:options[0].start()])
        prompt = re.sub(r'(?:Виберіть|Оберіть)\b.*', '', prompt, flags=re.I | re.S).strip()
        parsed_options = []
        for option_index, option in enumerate(options):
            option_end = options[option_index + 1].start() if option_index + 1 < len(options) else len(block)
            value = clean(block[option.end():option_end])
            value = re.sub(r'(?:Виберіть|Оберіть)\b.*', '', value, flags=re.I | re.S).strip()
            if value:
                label = LABELS.get(option.group(1).lower(), option.group(1).lower())
                parsed_options.append({'id': label, 'text': value})
        if prompt and len(parsed_options) >= 2:
            result.append({'id': number, 'prompt': prompt, 'options': parsed_options})
            seen.add(number)
    return result


def parse_answers(text: str):
    answers = {}
    for match in ANSWER_ANY.finditer(text):
        number = match.group(1).upper()
        if number not in answers:
            answers[number] = [LABELS.get(label.strip().lower(), label.strip().lower()) for label in match.group(2).split(',')]
    return answers


def parse_explanations(text: str, questions):
    markers = list(re.finditer(r'(?m)^\s*(A?\d+)\s+([a-eА-Е](?:\s*,\s*[a-eА-Е])?)\s+(?!\s*FL-)', text))
    explanations = {}
    label_chars = {'a': 'aAаА', 'b': 'bBбБ', 'c': 'cCвВ', 'd': 'dDгГ', 'e': 'eEдД'}
    for question in questions:
        question_id = question['id']
        correct = set(question.get('correct', []))
        start = None
        for marker in markers:
            if marker.group(1).upper() == question_id and {LABELS.get(item.strip().lower(), item.strip().lower()) for item in marker.group(2).split(',')} == correct:
                start = marker.start()
                break
        if start is None:
            continue
        end = len(text)
        for marker in markers:
            if marker.start() > start:
                end = marker.start()
                break
        block = text[start:end]
        bodies = []
        for label in correct:
            chars = label_chars.get(label, label)
            pattern = re.compile(rf'(?mi)(?:^|\s)[{chars}]\s*[.)]\s*(.*?)(?=\s+[a-eА-Е]\s*[.)]\s*|\bFL-|\Z)', re.S)
            match = pattern.search(block)
            if match:
                body = clean(match.group(1))
                if body:
                    bodies.append(body)
        if bodies:
            explanations[question_id] = '\n\n'.join(bodies)
        else:
            fallback = re.sub(r'^\s*A?\d+\s+[a-eА-Е](?:\s*,\s*[a-eА-Е])?\s+', '', block)
            fallback = re.sub(r'\bFL-[\d.]+\s+K\d\s+1.*$', '', fallback, flags=re.S)
            fallback = clean(fallback)
            if fallback:
                explanations[question_id] = fallback
    return explanations


all_sets = []
for exam, (questions_file, answers_file, version) in FILES.items():
    questions = parse_questions(pdf_text(DOWNLOADS / questions_file))
    answer_text = pdf_text(DOWNLOADS / answers_file)
    answers = parse_answers(answer_text)
    explanations = parse_explanations(answer_text, [{**question, 'correct': answers.get(question['id'], [])} for question in questions])
    for question in questions:
        question['correct'] = answers.get(question['id'], [])
        question['explanation'] = explanations.get(question['id'], 'Пояснення дивіться у відповідному офіційному документі з відповідями.')
        question['exam'] = exam
        question['version'] = version
    all_sets.append({'exam': exam, 'version': version, 'questions': questions})

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(all_sets, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({item['exam']: {'questions': len(item['questions']), 'answered': sum(bool(q['correct']) for q in item['questions'])} for item in all_sets}, ensure_ascii=False))
