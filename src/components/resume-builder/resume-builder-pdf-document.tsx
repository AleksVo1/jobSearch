import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

import type { ResumeBuilderData } from "@/features/resume-builder/types";

function joinParts(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean).join(" | ");
}

function truncateText(text: string, limit: number) {
  const normalized = text.trim();

  if (normalized.length <= limit) {
    return normalized;
  }

  return `${normalized.slice(0, limit).trimEnd()}...`;
}

function createStyles(isCompact: boolean) {
  return StyleSheet.create({
    page: {
      paddingTop: isCompact ? 30 : 36,
      paddingBottom: isCompact ? 32 : 40,
      paddingHorizontal: isCompact ? 30 : 38,
      fontSize: isCompact ? 9.8 : 10.5,
      fontFamily: "Helvetica",
      color: "#0f172a",
      lineHeight: isCompact ? 1.3 : 1.45,
    },
    header: {
      marginBottom: isCompact ? 10 : 14,
      paddingBottom: isCompact ? 8 : 10,
      borderBottomWidth: 1,
      borderBottomColor: "#cbd5e1",
    },
    name: {
      fontSize: isCompact ? 20 : 22,
      fontFamily: "Helvetica-Bold",
      marginBottom: isCompact ? 7 : 9,
    },
    jobTitle: {
      fontSize: isCompact ? 10.3 : 11.5,
      marginBottom: isCompact ? 6 : 8,
    },
    contactRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: isCompact ? 6 : 8,
    },
    contactText: {
      fontSize: isCompact ? 9 : 9.5,
      color: "#334155",
    },
    section: {
      marginTop: isCompact ? 6 : 8,
      marginBottom: isCompact ? 4 : 6,
    },
    sectionTitle: {
      fontSize: isCompact ? 10 : 10.8,
      textTransform: "uppercase",
      letterSpacing: isCompact ? 0.9 : 1.2,
      color: "#475569",
      paddingBottom: isCompact ? 3 : 4,
      marginBottom: isCompact ? 4 : 6,
      borderBottomWidth: 1,
      borderBottomColor: "#cbd5e1",
      fontFamily: "Helvetica-Bold",
    },
    paragraph: {
      fontSize: isCompact ? 9.8 : 10.5,
    },
    groupedBlock: {
      marginBottom: isCompact ? 3 : 5,
    },
    groupedLabel: {
      fontFamily: "Helvetica-Bold",
      fontSize: isCompact ? 9.6 : 10,
    },
    listLine: {
      marginTop: isCompact ? 1 : 2,
    },
    itemBlock: {
      marginBottom: isCompact ? 5 : 8,
    },
    itemHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
      marginBottom: isCompact ? 1 : 2,
    },
    itemTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: isCompact ? 9.9 : 10.5,
    },
    itemMeta: {
      fontSize: isCompact ? 9 : 9.5,
      color: "#475569",
    },
    bullet: {
      flexDirection: "row",
      gap: isCompact ? 4 : 6,
      marginTop: isCompact ? 1 : 2,
    },
    bulletDot: {
      width: 8,
      fontSize: isCompact ? 9.5 : 10,
    },
    bulletText: {
      flex: 1,
    },
    link: {
      color: "#0f172a",
      textDecoration: "none",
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
  const summaryText = resume.summary.trim()
    ? isCompact
      ? truncateText(resume.summary, 360)
      : resume.summary.trim()
    : "Add a short QA-focused summary in the editor to generate the final ATS resume content.";
  const contactItems = [
    resume.personalInfo.location,
    resume.personalInfo.email,
    resume.personalInfo.phone,
    resume.personalInfo.linkedin,
    resume.personalInfo.github,
    resume.personalInfo.portfolio,
  ]
    .map((item) => item.trim())
    .filter(Boolean);

  const skillGroups = [
    ["Testing", resume.skills.testing],
    ["Tools", resume.skills.tools],
    ["Databases", resume.skills.databases],
    ["Automation", resume.skills.automation],
    ["Mobile", resume.skills.mobile],
    ["Processes", resume.skills.processes],
    ["Other", resume.skills.other],
  ] as const;

  const workExperience = resume.workExperience.map((item) => ({
    ...item,
    bullets: item.bullets.slice(0, isCompact ? 4 : 12),
  }));
  const certifications = resume.certifications.slice(0, isCompact ? 3 : 8);
  const projects = resume.projects.slice(0, isCompact ? 2 : 6);

  return (
    <Document title="ATS Resume">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>
            {[resume.personalInfo.firstName, resume.personalInfo.lastName]
              .map((value) => value.trim())
              .filter(Boolean)
              .join(" ") || "Your Name"}
          </Text>
          <Text style={styles.jobTitle}>
            {resume.personalInfo.jobTitle.trim() || "QA Engineer"}
          </Text>
          <View style={styles.contactRow}>
            {contactItems.length > 0 ? (
              contactItems.map((item) => (
                <Text key={item} style={styles.contactText}>
                  {item}
                </Text>
              ))
            ) : (
              <Text style={styles.contactText}>
                Add location, email, phone, and links in the editor.
              </Text>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Professional Summary</Text>
          <Text style={styles.paragraph}>{summaryText}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skills</Text>
          {skillGroups
            .filter(([, values]) => values.length > 0)
            .map(([label, values]) => (
              <View key={label} style={styles.groupedBlock}>
                <Text style={styles.groupedLabel}>{label}</Text>
                <Text style={styles.listLine}>{values.join(", ")}</Text>
              </View>
            ))}
          {skillGroups.every(([, values]) => values.length === 0) ? (
            <Text style={styles.paragraph}>
              Add grouped QA skills in the editor.
            </Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Work Experience</Text>
          {workExperience.length > 0 ? (
            workExperience.map((item) => (
              <View key={item.id} style={styles.itemBlock}>
                <View style={styles.itemHeader}>
                  <View>
                    <Text style={styles.itemTitle}>
                      {joinParts([item.position, item.company]) || "Experience item"}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {joinParts([item.location, item.technologies.join(", ")])}
                    </Text>
                  </View>
                  <Text style={styles.itemMeta}>
                    {item.startDate || "Start"} - {item.isCurrent ? "Present" : item.endDate || "End"}
                  </Text>
                </View>
                {item.bullets.map((bullet, index) => (
                  <View key={`${item.id}-${index}`} style={styles.bullet}>
                    <Text style={styles.bulletDot}>-</Text>
                    <Text style={styles.bulletText}>{bullet}</Text>
                  </View>
                ))}
              </View>
            ))
          ) : (
            <Text style={styles.paragraph}>
              Add at least one experience entry.
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Education</Text>
          {resume.education.length > 0 ? (
            resume.education.map((item) => (
              <View key={item.id} style={styles.itemBlock}>
                <Text style={styles.itemTitle}>
                  {item.institution || "Education item"}
                </Text>
                <Text style={styles.itemMeta}>
                  {joinParts([
                    item.degree,
                    item.fieldOfStudy,
                    item.location,
                    joinParts([item.startYear, item.endYear]),
                  ])}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.paragraph}>Add education details.</Text>
          )}
        </View>

        {resume.languages.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Languages</Text>
            {resume.languages.map((item) => (
              <Text key={item.id} style={styles.listLine}>
                {joinParts([item.language, item.level])}
              </Text>
            ))}
          </View>
        ) : null}

        {certifications.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {certifications.map((item) => (
              <View key={item.id} style={styles.groupedBlock}>
                <Text style={styles.listLine}>
                  {joinParts([item.name, item.issuer, item.date])}
                </Text>
                {item.credentialUrl.trim() ? (
                  <Link src={item.credentialUrl.trim()} style={styles.link}>
                    {item.credentialUrl.trim()}
                  </Link>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Projects</Text>
            {projects.map((item) => (
              <View key={item.id} style={styles.itemBlock}>
                <Text style={styles.itemTitle}>
                  {joinParts([item.name, item.role]) || "Project"}
                </Text>
                <Text style={styles.paragraph}>{item.description}</Text>
                {item.technologies.length > 0 ? (
                  <Text style={styles.itemMeta}>{item.technologies.join(", ")}</Text>
                ) : null}
                {item.url.trim() ? (
                  <Link src={item.url.trim()} style={styles.link}>
                    {item.url.trim()}
                  </Link>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}
