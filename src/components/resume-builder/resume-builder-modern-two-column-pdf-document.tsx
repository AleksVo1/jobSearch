import {
  Document,
  Image as PdfImage,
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

function formatDateRange(item: {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}) {
  const start = item.startDate.trim();
  const end = item.isCurrent ? "Present" : item.endDate.trim();

  return [start, end].filter(Boolean).join(" - ");
}

function createStyles(isCompact: boolean) {
  return StyleSheet.create({
    page: {
      paddingTop: isCompact ? 26 : 32,
      paddingBottom: isCompact ? 28 : 34,
      paddingHorizontal: isCompact ? 28 : 34,
      fontFamily: "Helvetica",
      fontSize: isCompact ? 9.1 : 9.8,
      lineHeight: isCompact ? 1.26 : 1.36,
      color: "#0f172a",
      backgroundColor: "#ffffff",
    },
    header: {
      flexDirection: "row",
      gap: 16,
      marginBottom: isCompact ? 12 : 16,
      padding: isCompact ? 12 : 14,
      borderRadius: 12,
      backgroundColor: "#eff6ff",
      borderWidth: 1,
      borderColor: "#bfdbfe",
    },
    headerText: {
      flex: 1,
    },
    titleBlock: {
      marginBottom: isCompact ? 7 : 9,
    },
    photo: {
      width: isCompact ? 68 : 78,
      height: isCompact ? 68 : 78,
      borderRadius: 39,
      objectFit: "cover",
    },
    name: {
      fontSize: isCompact ? 24 : 29,
      fontFamily: "Helvetica-Bold",
      marginBottom: isCompact ? 4 : 6,
    },
    role: {
      fontSize: isCompact ? 11.5 : 13.5,
      color: "#2563eb",
      marginBottom: 0,
    },
    contacts: {
      fontSize: isCompact ? 8.8 : 9.4,
      color: "#475569",
      marginBottom: 0,
    },
    contactRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: isCompact ? 2 : 3,
    },
    contactBadge: {
      minWidth: isCompact ? 14 : 16,
      height: isCompact ? 14 : 16,
      paddingHorizontal: isCompact ? 3 : 4,
      borderRadius: 3,
      backgroundColor: "#dbeafe",
      borderWidth: 1,
      borderColor: "#93c5fd",
      alignItems: "center",
      justifyContent: "center",
    },
    contactBadgeText: {
      fontSize: isCompact ? 6.9 : 7.4,
      fontFamily: "Helvetica-Bold",
      color: "#1d4ed8",
    },
    contactValue: {
      flex: 1,
      fontSize: isCompact ? 8.8 : 9.4,
      color: "#475569",
    },
    columns: {
      flexDirection: "row",
      gap: isCompact ? 18 : 22,
      alignItems: "flex-start",
    },
    mainColumn: {
      width: "66%",
    },
    sidebar: {
      width: "34%",
      backgroundColor: "#eff6ff",
      borderRadius: 8,
      paddingTop: isCompact ? 10 : 12,
      paddingBottom: isCompact ? 10 : 12,
      paddingHorizontal: isCompact ? 9 : 11,
    },
    section: {
      marginBottom: isCompact ? 8 : 11,
    },
    sidebarSection: {
      marginBottom: isCompact ? 7 : 10,
    },
    sectionTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: isCompact ? 4 : 6,
    },
    sectionBadge: {
      width: isCompact ? 10 : 11,
      height: isCompact ? 10 : 11,
      borderRadius: 2,
      backgroundColor: "#2563eb",
    },
    sectionTitle: {
      fontSize: isCompact ? 9.1 : 10,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: "#475569",
      fontFamily: "Helvetica-Bold",
    },
    body: {
      fontSize: isCompact ? 9.1 : 9.8,
    },
    sidebarBody: {
      fontSize: isCompact ? 8.7 : 9.2,
      color: "#0f172a",
    },
    itemBlock: {
      marginBottom: isCompact ? 5 : 7,
    },
    itemTitle: {
      fontSize: isCompact ? 9.3 : 10,
      fontFamily: "Helvetica-Bold",
      marginBottom: 1,
    },
    itemMeta: {
      fontSize: isCompact ? 8.7 : 9.2,
      color: "#475569",
    },
    bullet: {
      flexDirection: "row",
      gap: 5,
      marginTop: 1,
    },
    bulletDot: {
      width: 7,
      fontSize: isCompact ? 9 : 9.4,
    },
    bulletText: {
      flex: 1,
      fontSize: isCompact ? 9.1 : 9.7,
    },
    earlierText: {
      fontSize: isCompact ? 8.6 : 9.1,
      color: "#475569",
      marginTop: isCompact ? 2 : 3,
    },
    skillGroup: {
      marginBottom: isCompact ? 5 : 7,
    },
    skillLabel: {
      fontSize: isCompact ? 8.9 : 9.4,
      fontFamily: "Helvetica-Bold",
      marginBottom: 1,
    },
    iconLine: {
      marginBottom: isCompact ? 2 : 3,
    },
    link: {
      color: "#2563eb",
      textDecoration: "none",
    },
  });
}

export function ResumeBuilderModernTwoColumnPdfDocument({
  resume,
}: {
  resume: ResumeBuilderData;
}) {
  const isCompact = resume.layout.density === "compact";
  const styles = createStyles(isCompact);
  const showPhoto = resume.layout.showPhotoInPdf && resume.personalInfo.photoUrl.trim();
  const summary = resume.summary.trim()
    ? isCompact
      ? truncateText(resume.summary, 300)
      : resume.summary.trim()
    : "";
  const fullName = [resume.personalInfo.firstName, resume.personalInfo.lastName]
    .map((value) => value.trim())
    .filter(Boolean)
    .join(" ");
  const jobTitle = resume.personalInfo.jobTitle.trim();
  const visibleExperience = resume.workExperience.slice(0, isCompact ? 5 : 6);
  const earlierExperience = resume.workExperience.slice(isCompact ? 5 : 6);
  const workExperience = visibleExperience.map((item) => ({
    ...item,
    bullets: item.bullets.slice(0, isCompact ? 3 : 4),
  }));
  const projects = resume.projects.slice(0, isCompact ? 1 : 2);
  const certifications = resume.certifications.slice(0, isCompact ? 3 : 5);
  const skillGroups = [
    ["Testing", resume.skills.testing],
    ["Tools", resume.skills.tools],
    ["Automation", resume.skills.automation],
    ["Mobile", resume.skills.mobile],
    ["Processes", resume.skills.processes],
    ["Other", [...resume.skills.databases, ...resume.skills.other]],
  ] as const;
  const contactItems = [
    { icon: "L", value: resume.personalInfo.location.trim(), href: null },
    { icon: "@", value: resume.personalInfo.email.trim(), href: null },
    { icon: "T", value: resume.personalInfo.phone.trim(), href: null },
    {
      icon: "in",
      value: resume.personalInfo.linkedin.trim(),
      href: resume.personalInfo.linkedin.trim() || null,
    },
    {
      icon: "gh",
      value: resume.personalInfo.github.trim(),
      href: resume.personalInfo.github.trim() || null,
    },
    {
      icon: "web",
      value: resume.personalInfo.portfolio.trim(),
      href: resume.personalInfo.portfolio.trim() || null,
    },
  ].filter((item) => item.value);
  const hasSkills = skillGroups.some(([, values]) => values.length > 0);

  return (
    <Document title="Modern Resume">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          {showPhoto ? (
            <PdfImage
              src={resume.personalInfo.photoUrl.trim()}
              style={styles.photo}
            />
          ) : null}
          <View style={styles.headerText}>
            {fullName || jobTitle ? (
              <View style={styles.titleBlock}>
                {fullName ? <Text style={styles.name}>{fullName}</Text> : null}
                {jobTitle ? <Text style={styles.role}>{jobTitle}</Text> : null}
              </View>
            ) : null}
            {contactItems.map((item) => (
              <View key={`${item.icon}-${item.value}`} style={styles.contactRow}>
                <View style={styles.contactBadge}>
                  <Text style={styles.contactBadgeText}>{item.icon}</Text>
                </View>
                {item.href ? (
                  <Link src={item.href} style={[styles.contactValue, styles.link]}>
                    {item.value}
                  </Link>
                ) : (
                  <Text style={styles.contactValue}>{item.value}</Text>
                )}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.columns}>
          <View style={styles.mainColumn}>
            {summary ? (
              <View style={styles.section}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Professional Summary</Text>
                </View>
                <Text style={styles.body}>{summary}</Text>
              </View>
            ) : null}

            {workExperience.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Work Experience</Text>
                </View>
                {workExperience.map((item) => (
                  <View key={item.id} style={styles.itemBlock}>
                    <Text style={styles.itemTitle}>
                      {joinParts([item.position, item.company])}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {joinParts([
                        item.location,
                        formatDateRange(item),
                      ])}
                    </Text>
                    {item.bullets.map((bullet, index) => (
                      <View key={`${item.id}-${index}`} style={styles.bullet}>
                        <Text style={styles.bulletDot}>-</Text>
                        <Text style={styles.bulletText}>{bullet}</Text>
                      </View>
                    ))}
                  </View>
                ))}
                {earlierExperience.length > 0 ? (
                  <Text style={styles.earlierText}>
                    Earlier experience:{" "}
                    {earlierExperience
                      .map((item) => joinParts([item.position, item.company]))
                      .filter(Boolean)
                      .join("; ")}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {projects.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Projects</Text>
                </View>
                {projects.map((item) => (
                  <View key={item.id} style={styles.itemBlock}>
                    <Text style={styles.itemTitle}>
                      {joinParts([item.name, item.role])}
                    </Text>
                    <Text style={styles.body}>{item.description}</Text>
                    {item.technologies.length > 0 ? (
                      <Text style={styles.itemMeta}>{item.technologies.join(", ")}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.sidebar}>
            {hasSkills ? (
              <View style={styles.sidebarSection}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Skills</Text>
                </View>
                {skillGroups
                  .filter(([, values]) => values.length > 0)
                  .map(([label, values]) => (
                    <View key={label} style={styles.skillGroup}>
                      <Text style={styles.skillLabel}>{label}</Text>
                      <Text style={styles.sidebarBody}>{values.join(", ")}</Text>
                    </View>
                  ))}
              </View>
            ) : null}

            {resume.languages.length > 0 ? (
              <View style={styles.sidebarSection}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Languages</Text>
                </View>
                {resume.languages.map((item) => (
                  <Text key={item.id} style={[styles.sidebarBody, styles.iconLine]}>
                    {joinParts([item.language, item.level])}
                  </Text>
                ))}
              </View>
            ) : null}

            {resume.education.length > 0 ? (
              <View style={styles.sidebarSection}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Education</Text>
                </View>
                {resume.education.map((item) => (
                  <View key={item.id} style={styles.itemBlock}>
                    <Text style={styles.skillLabel}>
                      {item.institution}
                    </Text>
                    <Text style={styles.sidebarBody}>
                      {joinParts([
                        item.degree,
                        item.fieldOfStudy,
                        item.location,
                        joinParts([item.startYear, item.endYear]),
                      ])}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {certifications.length > 0 ? (
              <View style={styles.sidebarSection}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionBadge} />
                  <Text style={styles.sectionTitle}>Certifications</Text>
                </View>
                {certifications.map((item) => (
                  <View key={item.id} style={styles.itemBlock}>
                    <Text style={styles.skillLabel}>{item.name}</Text>
                    <Text style={styles.sidebarBody}>
                      {joinParts([item.issuer, item.date])}
                    </Text>
                    {item.credentialUrl.trim() ? (
                      <Link src={item.credentialUrl.trim()} style={[styles.sidebarBody, styles.link]}>
                        {item.credentialUrl.trim()}
                      </Link>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </Page>
    </Document>
  );
}
