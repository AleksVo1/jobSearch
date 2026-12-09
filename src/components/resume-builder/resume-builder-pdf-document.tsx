import {
  Document,
  Font,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

import type { ResumeBuilderData } from "@/features/resume-builder/types";

// Disable mid-word hyphenation (e.g. "docu-mentation", "market-places") so ATS parsers index intact keywords.
Font.registerHyphenationCallback((word) => [word]);

function joinParts(values: Array<string | null | undefined>, separator = " | ") {
  return values.map((value) => value?.trim()).filter(Boolean).join(separator);
}

function formatYearRange(startYear: string, endYear: string) {
  const start = startYear.trim();
  const end = endYear.trim();
  if (start && end) {
    return `${start} – ${end}`;
  }
  return start || end;
}

function formatLinkLabel(url: string, fallback: string) {
  const trimmed = url.trim();
  if (/linkedin\.com\/in\//i.test(trimmed)) {
    return "LinkedIn";
  }
  if (/github\.com\//i.test(trimmed)) {
    return "GitHub";
  }
  if (/freelancehunt\.com/i.test(trimmed)) {
    return "Freelancehunt Portfolio";
  }
  return fallback;
}

function ensureHttpUrl(url: string) {
  const trimmed = url.trim();
  if (!trimmed) {
    return "";
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function createStyles(isCompact: boolean) {
  return StyleSheet.create({
    page: {
      paddingTop: isCompact ? 28 : 34,
      paddingBottom: isCompact ? 34 : 40,
      paddingHorizontal: isCompact ? 32 : 38,
      fontSize: isCompact ? 10 : 10.5,
      fontFamily: "Helvetica",
      color: "#1f2937",
      lineHeight: isCompact ? 1.35 : 1.42,
    },
    header: {
      marginBottom: isCompact ? 9 : 12,
      paddingBottom: isCompact ? 7 : 9,
      borderBottomWidth: 1.5,
      borderBottomColor: "#1b365d",
    },
    name: {
      fontSize: isCompact ? 19.5 : 21,
      fontFamily: "Helvetica-Bold",
      color: "#1b365d",
      marginBottom: isCompact ? 3 : 4,
    },
    jobTitle: {
      fontSize: isCompact ? 10.5 : 11.5,
      fontFamily: "Helvetica-Bold",
      color: "#1f2937",
      marginBottom: isCompact ? 5 : 6,
    },
    contactRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      marginBottom: 2,
    },
    contactText: {
      fontSize: isCompact ? 9.5 : 10,
      color: "#4b5563",
    },
    contactLink: {
      fontSize: isCompact ? 9.5 : 10,
      color: "#1b365d",
      textDecoration: "none",
    },
    separator: {
      fontSize: isCompact ? 9.5 : 10,
      color: "#94a3b8",
      marginHorizontal: 5,
    },
    section: {
      marginTop: isCompact ? 6 : 8,
      marginBottom: isCompact ? 3 : 5,
    },
    sectionTitle: {
      fontSize: isCompact ? 10.5 : 11,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      color: "#1b365d",
      paddingBottom: 2.5,
      marginBottom: isCompact ? 4 : 5,
      borderBottomWidth: 1,
      borderBottomColor: "#cbd5e1",
      fontFamily: "Helvetica-Bold",
    },
    paragraph: {
      fontSize: isCompact ? 10 : 10.5,
    },
    groupedBlock: {
      marginBottom: isCompact ? 2.5 : 4,
    },
    groupedLabel: {
      fontFamily: "Helvetica-Bold",
      fontSize: isCompact ? 9.8 : 10.2,
      color: "#1f2937",
    },
    listLine: {
      fontSize: isCompact ? 9.8 : 10.2,
    },
    itemBlock: {
      marginBottom: isCompact ? 6 : 8,
    },
    itemHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 8,
      marginBottom: isCompact ? 1.5 : 2,
    },
    itemTitleRow: {
      flex: 1,
    },
    itemTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: isCompact ? 10 : 10.5,
      color: "#1f2937",
    },
    itemMeta: {
      fontSize: isCompact ? 9.4 : 9.8,
      color: "#4b5563",
    },
    itemDates: {
      fontSize: isCompact ? 9.4 : 9.8,
      fontFamily: "Helvetica-Bold",
      color: "#4b5563",
    },
    bullet: {
      flexDirection: "row",
      gap: isCompact ? 4 : 5,
      marginTop: isCompact ? 1.5 : 2,
    },
    bulletDot: {
      width: 8,
      fontSize: isCompact ? 9.8 : 10,
      color: "#1b365d",
    },
    bulletText: {
      flex: 1,
      fontSize: isCompact ? 9.8 : 10.2,
    },
    certRow: {
      marginBottom: isCompact ? 2.5 : 3.5,
    },
    link: {
      color: "#1b365d",
      textDecoration: "underline",
    },
    pageNumber: {
      position: "absolute",
      bottom: 14,
      right: 32,
      fontSize: 9,
      color: "#64748b",
    },
  });
}

export function ResumeBuilderPdfDocument({
  resume,
}: {
  resume: ResumeBuilderData;
}) {
  const isCompact = resume.layout.density === "compact";
  const styles = createStyles(isCompact);
  const summaryText = resume.summary.trim();
  const fullName = [resume.personalInfo.firstName, resume.personalInfo.lastName]
    .map((value) => value.trim())
    .filter(Boolean)
    .join(" ");
  const jobTitle = resume.personalInfo.jobTitle.trim();

  const primaryContacts: Array<{ key: string; text: string; href?: string }> = [
    resume.personalInfo.location.trim()
      ? { key: "location", text: resume.personalInfo.location.trim() }
      : null,
    resume.personalInfo.email.trim()
      ? {
          key: "email",
          text: resume.personalInfo.email.trim(),
          href: `mailto:${resume.personalInfo.email.trim()}`,
        }
      : null,
    resume.personalInfo.phone.trim()
      ? { key: "phone", text: resume.personalInfo.phone.trim() }
      : null,
  ].filter((item): item is { key: string; text: string; href?: string } =>
    Boolean(item)
  );

  const linkContacts: Array<{ key: string; text: string; href: string }> = [
    resume.personalInfo.linkedin.trim()
      ? {
          key: "linkedin",
          text: formatLinkLabel(resume.personalInfo.linkedin, "LinkedIn"),
          href: ensureHttpUrl(resume.personalInfo.linkedin),
        }
      : null,
    resume.personalInfo.github.trim()
      ? {
          key: "github",
          text: formatLinkLabel(resume.personalInfo.github, "GitHub"),
          href: ensureHttpUrl(resume.personalInfo.github),
        }
      : null,
    resume.personalInfo.portfolio.trim()
      ? {
          key: "portfolio",
          text: formatLinkLabel(resume.personalInfo.portfolio, "Portfolio"),
          href: ensureHttpUrl(resume.personalInfo.portfolio),
        }
      : null,
  ].filter((item): item is { key: string; text: string; href: string } =>
    Boolean(item)
  );

  const skillGroups = [
    ["Testing", resume.skills.testing],
    ["Automation", resume.skills.automation],
    ["Tools", resume.skills.tools],
    ["Web", resume.skills.web],
    ["Mobile", resume.skills.mobile],
    ["Databases", resume.skills.databases],
    ["Processes", resume.skills.processes],
    ["Other", resume.skills.other],
  ] as const;

  const workExperience = resume.workExperience;
  const certifications = resume.certifications;
  const projects = resume.projects;
  const hasSkills = skillGroups.some(([, values]) => values.length > 0);

  return (
    <Document title={fullName ? `${fullName} — Resume` : "ATS Resume"}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {fullName ? <Text style={styles.name}>{fullName}</Text> : null}
          {jobTitle ? <Text style={styles.jobTitle}>{jobTitle}</Text> : null}
          {primaryContacts.length > 0 ? (
            <View style={styles.contactRow}>
              {primaryContacts.map((item, idx) => (
                <View key={item.key} style={{ flexDirection: "row", alignItems: "center" }}>
                  {idx > 0 ? <Text style={styles.separator}>|</Text> : null}
                  {item.href ? (
                    <Link src={item.href} style={styles.contactLink}>
                      {item.text}
                    </Link>
                  ) : (
                    <Text style={styles.contactText}>{item.text}</Text>
                  )}
                </View>
              ))}
            </View>
          ) : null}
          {linkContacts.length > 0 ? (
            <View style={styles.contactRow}>
              {linkContacts.map((item, idx) => (
                <View key={item.key} style={{ flexDirection: "row", alignItems: "center" }}>
                  {idx > 0 ? <Text style={styles.separator}>|</Text> : null}
                  <Link src={item.href} style={styles.contactLink}>
                    {item.text}
                  </Link>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {summaryText ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={24}>
              Professional Summary
            </Text>
            <Text style={styles.paragraph}>{summaryText}</Text>
          </View>
        ) : null}

        {hasSkills ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={24}>
              Skills
            </Text>
            {skillGroups
              .filter(([, values]) => values.length > 0)
              .map(([label, values]) => (
                <View key={label} style={styles.groupedBlock}>
                  <Text style={styles.listLine}>
                    <Text style={styles.groupedLabel}>{label}: </Text>
                    {values.join(", ")}
                  </Text>
                </View>
              ))}
          </View>
        ) : null}

        {workExperience.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={36}>
              Work Experience
            </Text>
            {workExperience.map((item) => (
              <View key={item.id} style={styles.itemBlock}>
                <View wrap={false}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemTitleRow}>
                      <Text style={styles.itemTitle}>
                        {joinParts([item.position, item.company])}
                      </Text>
                      {item.location.trim() || item.technologies.length > 0 ? (
                        <Text style={styles.itemMeta}>
                          {joinParts([item.location, item.technologies.join(", ")])}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.itemDates}>
                      {item.startDate} – {item.isCurrent ? "Present" : item.endDate}
                    </Text>
                  </View>
                  {item.bullets[0] ? (
                    <View style={styles.bullet}>
                      <Text style={styles.bulletDot}>•</Text>
                      <Text style={styles.bulletText}>{item.bullets[0]}</Text>
                    </View>
                  ) : null}
                </View>
                {item.bullets.slice(1).map((bullet, index) => (
                  <View
                    key={`${item.id}-${index}`}
                    style={styles.bullet}
                    wrap={false}
                  >
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{bullet}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {resume.education.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={24}>
              Education
            </Text>
            {resume.education.map((item) => {
              const yearRange = formatYearRange(item.startYear, item.endYear);
              return (
                <View key={item.id} style={styles.itemBlock} wrap={false}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemTitle}>{item.institution}</Text>
                    {yearRange ? (
                      <Text style={styles.itemDates}>{yearRange}</Text>
                    ) : null}
                  </View>
                  {item.degree.trim() || item.fieldOfStudy.trim() || item.location.trim() ? (
                    <Text style={styles.itemMeta}>
                      {joinParts([item.degree, item.fieldOfStudy, item.location])}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {certifications.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={24}>
              Certifications
            </Text>
            {certifications.map((item) => {
              const details = joinParts([item.issuer, item.date], " | ");
              return (
                <View key={item.id} style={styles.certRow} wrap={false}>
                  <Text style={styles.listLine}>
                    {item.credentialUrl.trim() ? (
                      <Link
                        src={ensureHttpUrl(item.credentialUrl)}
                        style={styles.link}
                      >
                        {item.name.trim()}
                      </Link>
                    ) : (
                      <Text style={styles.groupedLabel}>{item.name.trim()}</Text>
                    )}
                    {details ? ` — ${details}` : ""}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {resume.languages.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={20}>
              Languages
            </Text>
            <Text style={styles.listLine}>
              {resume.languages
                .map((item) =>
                  [item.language.trim(), item.level.trim()]
                    .filter(Boolean)
                    .join(" — ")
                )
                .filter(Boolean)
                .join("  |  ")}
            </Text>
          </View>
        ) : null}

        {projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle} minPresenceAhead={24}>
              Projects
            </Text>
            {projects.map((item) => (
              <View key={item.id} style={styles.itemBlock} wrap={false}>
                <Text style={styles.itemTitle}>
                  {joinParts([item.name, item.role])}
                </Text>
                <Text style={styles.paragraph}>{item.description}</Text>
                {item.technologies.length > 0 ? (
                  <Text style={styles.itemMeta}>
                    {item.technologies.join(", ")}
                  </Text>
                ) : null}
                {item.url.trim() ? (
                  <Link src={ensureHttpUrl(item.url)} style={styles.link}>
                    {item.url.trim()}
                  </Link>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) =>
            totalPages > 1 && pageNumber > 1
              ? `Page ${pageNumber} of ${totalPages}`
              : ""
          }
          fixed
        />
      </Page>
    </Document>
  );
}
