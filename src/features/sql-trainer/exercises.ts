export type SqlTrainerLevel = "beginner" | "intermediate" | "advanced";

export type SqlTrainerExercise = {
  id: string;
  title: string;
  level: SqlTrainerLevel;
  task: string;
  hint: string;
  expectedQuery: string;
};

export type SqlTrainerTable = {
  name: string;
  description: string;
  columns: Array<{ name: string; type: string; key?: "PK" | "FK" }>;
  rows: Array<Record<string, string | number | boolean | null>>;
};

export const sqlTrainerTables: SqlTrainerTable[] = [
  {
    name: "departments",
    description: "Відділи компанії",
    columns: [
      { name: "id", type: "INTEGER", key: "PK" },
      { name: "name", type: "VARCHAR" },
      { name: "location", type: "VARCHAR" },
    ],
    rows: [
      { id: 1, name: "QA", location: "Kyiv" },
      { id: 2, name: "Engineering", location: "Lviv" },
      { id: 3, name: "Product", location: "Warsaw" },
      { id: 4, name: "Support", location: "Kyiv" },
    ],
  },
  {
    name: "employees",
    description: "Працівники та їхні зарплати",
    columns: [
      { name: "id", type: "INTEGER", key: "PK" },
      { name: "first_name", type: "VARCHAR" },
      { name: "last_name", type: "VARCHAR" },
      { name: "department_id", type: "INTEGER", key: "FK" },
      { name: "salary", type: "INTEGER" },
      { name: "hire_date", type: "DATE" },
      { name: "is_active", type: "BOOLEAN" },
    ],
    rows: [
      { id: 1, first_name: "Olena", last_name: "Koval", department_id: 1, salary: 72000, hire_date: "2022-03-14", is_active: true },
      { id: 2, first_name: "Taras", last_name: "Bondar", department_id: 2, salary: 91000, hire_date: "2020-09-01", is_active: true },
      { id: 3, first_name: "Iryna", last_name: "Melnyk", department_id: 1, salary: 58000, hire_date: "2023-06-20", is_active: true },
      { id: 4, first_name: "Maksym", last_name: "Shevchenko", department_id: 3, salary: 68000, hire_date: "2021-11-08", is_active: false },
      { id: 5, first_name: "Anna", last_name: "Tkachenko", department_id: 2, salary: 84000, hire_date: "2022-01-17", is_active: true },
      { id: 6, first_name: "Dmytro", last_name: "Lis", department_id: 4, salary: 49000, hire_date: "2024-02-12", is_active: true },
      { id: 7, first_name: "Sofiia", last_name: "Moroz", department_id: 1, salary: 76000, hire_date: "2019-07-03", is_active: true },
      { id: 8, first_name: "Andrii", last_name: "Kravets", department_id: 3, salary: 63000, hire_date: "2023-10-09", is_active: true },
    ],
  },
  {
    name: "projects",
    description: "Проєкти, бюджет і стан",
    columns: [
      { name: "id", type: "INTEGER", key: "PK" },
      { name: "name", type: "VARCHAR" },
      { name: "department_id", type: "INTEGER", key: "FK" },
      { name: "budget", type: "INTEGER" },
      { name: "status", type: "VARCHAR" },
    ],
    rows: [
      { id: 1, name: "Mobile App", department_id: 2, budget: 180000, status: "active" },
      { id: 2, name: "API Automation", department_id: 1, budget: 95000, status: "active" },
      { id: 3, name: "Analytics", department_id: 3, budget: 120000, status: "paused" },
      { id: 4, name: "Regression Suite", department_id: 1, budget: 70000, status: "active" },
      { id: 5, name: "Help Center", department_id: 4, budget: 40000, status: "completed" },
    ],
  },
  {
    name: "employee_projects",
    description: "Участь працівників у проєктах",
    columns: [
      { name: "employee_id", type: "INTEGER", key: "FK" },
      { name: "project_id", type: "INTEGER", key: "FK" },
      { name: "hours", type: "INTEGER" },
      { name: "role", type: "VARCHAR" },
    ],
    rows: [
      { employee_id: 1, project_id: 2, hours: 90, role: "QA Lead" },
      { employee_id: 1, project_id: 4, hours: 35, role: "Reviewer" },
      { employee_id: 2, project_id: 1, hours: 120, role: "Backend Developer" },
      { employee_id: 3, project_id: 2, hours: 65, role: "QA Engineer" },
      { employee_id: 5, project_id: 1, hours: 105, role: "Mobile Developer" },
      { employee_id: 7, project_id: 4, hours: 110, role: "QA Engineer" },
      { employee_id: 8, project_id: 3, hours: 45, role: "Product Analyst" },
      { employee_id: 6, project_id: 5, hours: 80, role: "Support Specialist" },
    ],
  },
];

export const sqlTrainerExercises: SqlTrainerExercise[] = [
  {
    id: "select-active-employees",
    title: "Активні працівники",
    level: "beginner",
    task: "Виведіть first_name, last_name і salary усіх активних працівників.",
    hint: "Використайте SELECT і умову WHERE для is_active.",
    expectedQuery: "SELECT first_name, last_name, salary\nFROM employees\nWHERE is_active = TRUE;",
  },
  {
    id: "qa-salary-filter",
    title: "QA із зарплатою від 60 000",
    level: "beginner",
    task: "Знайдіть працівників department_id = 1 із зарплатою не менше 60000. Виведіть first_name, last_name і salary.",
    hint: "Поєднайте дві умови оператором AND.",
    expectedQuery: "SELECT first_name, last_name, salary\nFROM employees\nWHERE department_id = 1 AND salary >= 60000;",
  },
  {
    id: "top-three-salaries",
    title: "Три найбільші зарплати",
    level: "beginner",
    task: "Виведіть first_name, last_name і salary трьох працівників із найбільшою зарплатою.",
    hint: "Відсортуйте salary за спаданням і використайте LIMIT.",
    expectedQuery: "SELECT first_name, last_name, salary\nFROM employees\nORDER BY salary DESC\nLIMIT 3;",
  },
  {
    id: "employee-count-by-department",
    title: "Кількість працівників",
    level: "intermediate",
    task: "Порахуйте працівників у кожному department_id. Назвіть колонку з кількістю employee_count.",
    hint: "Потрібні COUNT(*) і GROUP BY.",
    expectedQuery: "SELECT department_id, COUNT(*) AS employee_count\nFROM employees\nGROUP BY department_id;",
  },
  {
    id: "employees-with-departments",
    title: "Працівники та відділи",
    level: "intermediate",
    task: "Виведіть first_name, last_name та department_name для кожного працівника. department_name — це departments.name.",
    hint: "З’єднайте employees і departments за department_id.",
    expectedQuery: "SELECT e.first_name, e.last_name, d.name AS department_name\nFROM employees AS e\nJOIN departments AS d ON d.id = e.department_id;",
  },
  {
    id: "average-salary-by-department",
    title: "Середня зарплата відділів",
    level: "intermediate",
    task: "Виведіть department_name і average_salary для відділів, де середня зарплата перевищує 60000.",
    hint: "Використайте JOIN, AVG, GROUP BY та HAVING.",
    expectedQuery: "SELECT d.name AS department_name, AVG(e.salary) AS average_salary\nFROM departments AS d\nJOIN employees AS e ON e.department_id = d.id\nGROUP BY d.name\nHAVING AVG(e.salary) > 60000;",
  },
  {
    id: "projects-with-member-count",
    title: "Команди проєктів",
    level: "intermediate",
    task: "Виведіть усі проєкти та кількість їх учасників у колонці member_count, включно з проєктами без учасників.",
    hint: "Почніть із projects і використайте LEFT JOIN.",
    expectedQuery: "SELECT p.name AS project_name, COUNT(ep.employee_id) AS member_count\nFROM projects AS p\nLEFT JOIN employee_projects AS ep ON ep.project_id = p.id\nGROUP BY p.id, p.name;",
  },
  {
    id: "employees-without-projects",
    title: "Без проєктів",
    level: "intermediate",
    task: "Знайдіть працівників, яких не призначено на жоден проєкт. Виведіть first_name і last_name.",
    hint: "LEFT JOIN та перевірка IS NULL допоможуть знайти відсутні зв’язки.",
    expectedQuery: "SELECT e.first_name, e.last_name\nFROM employees AS e\nLEFT JOIN employee_projects AS ep ON ep.employee_id = e.id\nWHERE ep.project_id IS NULL;",
  },
  {
    id: "project-total-hours",
    title: "Години за проєктами",
    level: "advanced",
    task: "Для кожного проєкту з учасниками виведіть project_name і total_hours — суму відпрацьованих годин.",
    hint: "З’єднайте projects з employee_projects і використайте SUM.",
    expectedQuery: "SELECT p.name AS project_name, SUM(ep.hours) AS total_hours\nFROM projects AS p\nJOIN employee_projects AS ep ON ep.project_id = p.id\nGROUP BY p.id, p.name;",
  },
  {
    id: "above-average-salary",
    title: "Вище середньої зарплати",
    level: "advanced",
    task: "Виведіть first_name, last_name і salary працівників, зарплата яких вища за середню по компанії.",
    hint: "Порівняйте salary з результатом підзапиту SELECT AVG(...).",
    expectedQuery: "SELECT first_name, last_name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);",
  },
  {
    id: "highest-paid-in-department",
    title: "Найвища зарплата у відділі",
    level: "advanced",
    task: "Знайдіть працівників із максимальною зарплатою у своєму відділі. Виведіть first_name, last_name, department_id і salary.",
    hint: "Використайте корельований підзапит із MAX(salary).",
    expectedQuery: "SELECT e.first_name, e.last_name, e.department_id, e.salary\nFROM employees AS e\nWHERE e.salary = (\n  SELECT MAX(e2.salary)\n  FROM employees AS e2\n  WHERE e2.department_id = e.department_id\n);",
  },
  {
    id: "active-project-workload",
    title: "Навантаження активних проєктів",
    level: "advanced",
    task: "Виведіть first_name, last_name і total_hours для активних працівників, які мають щонайменше 30 годин на активних проєктах.",
    hint: "Потрібні три таблиці, дві умови, GROUP BY та HAVING.",
    expectedQuery: "SELECT e.first_name, e.last_name, SUM(ep.hours) AS total_hours\nFROM employees AS e\nJOIN employee_projects AS ep ON ep.employee_id = e.id\nJOIN projects AS p ON p.id = ep.project_id\nWHERE e.is_active = TRUE AND p.status = 'active'\nGROUP BY e.id, e.first_name, e.last_name\nHAVING SUM(ep.hours) >= 30;",
  },
];

export const sqlTrainerLevelLabels: Record<SqlTrainerLevel, string> = {
  beginner: "Простий",
  intermediate: "Середній",
  advanced: "Складний",
};
