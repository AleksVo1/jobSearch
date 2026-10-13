import {
  Circle,
  Document,
  Image as PdfImage,
  Line,
  Link,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";

import type { ResumeBuilderData } from "@/features/resume-builder/types";

function joinParts(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean).join(" | ");
}

function webLink(value: string) {
  const raw = value.trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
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
      alignItems: "center",
      gap: 18,
      marginBottom: isCompact ? 16 : 22,
      paddingBottom: isCompact ? 14 : 18,
      borderBottomWidth: 2,
      borderBottomColor: "#0f766e",
    },
    headerText: {
      flex: 1,
      minWidth: 0,
    },
    titleBlock: {
      marginBottom: isCompact ? 8 : 10,
    },
    photo: {
      width: isCompact ? 68 : 78,
      height: isCompact ? 68 : 78,
      borderRadius: 8,
      objectFit: "cover",
    },
    name: {
      fontSize: isCompact ? 26 : 32,
      fontFamily: "Helvetica-Bold",
      lineHeight: 1.12,
      marginBottom: isCompact ? 6 : 8,
    },
    role: {
      fontSize: isCompact ? 11.5 : 13.5,
      lineHeight: 1.18,
      color: "#0f766e",
      marginBottom: 0,
    },
    contacts: {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: 12,
      rowGap: 5,
      marginTop: 2,
    },
    contactRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      maxWidth: "100%",
    },
    contactValue: {
      fontSize: isCompact ? 8.2 : 8.8,
      color: "#475569",
    },
    socialRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
    },
    socialLink: {
      width: 27,
      height: 27,
      padding: 6,
      backgroundColor: "#eaf3f2",
      borderRadius: 6,
    },
    columns: {
      flexDirection: "row",
      gap: isCompact ? 18 : 22,
      alignItems: "flex-start",
    },
    mainColumn: {
      flex: 1,
      minWidth: 0,
    },
    sidebar: {
      width: "31%",
      flexShrink: 0,
      backgroundColor: "#f1f5f5",
      borderRadius: 4,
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
      backgroundColor: "#0f766e",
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
      marginBottom: 3,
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
      marginBottom: 3,
    },
    iconLine: {
      marginBottom: isCompact ? 2 : 3,
    },
    link: {
      color: "#0f766e",
      textDecoration: "none",
    },
  });
}

function ContactIcon({
  kind,
}: {
  kind: "location" | "email" | "phone" | "linkedin" | "github" | "portfolio";
}) {
  const size = kind === "linkedin" || kind === "github" || kind === "portfolio" ? 15 : 11;
  const stroke = kind === "linkedin" ? "#0a66c2" : kind === "github" ? "#181717" : "#0f766e";

  if (kind === "location") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M12 21s-6-4.35-6-10a6 6 0 1 1 12 0c0 5.65-6 10-6 10z"
          stroke={stroke}
          strokeWidth="1.8"
          fill="none"
        />
        <Circle cx="12" cy="11" r="2.2" fill={stroke} />
      </Svg>
    );
  }

  if (kind === "email") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect
          x="3.5"
          y="6"
          width="17"
          height="12"
          rx="2"
          stroke={stroke}
          strokeWidth="1.8"
          fill="none"
        />
        <Path d="M4.5 8l7.5 5.5L19.5 8" stroke={stroke} strokeWidth="1.8" fill="none" />
      </Svg>
    );
  }

  if (kind === "phone") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M7.5 4.5h3l1.2 3.2-1.7 1.7a13 13 0 0 0 4.5 4.5l1.7-1.7 3.3 1.2v3c0 .8-.7 1.5-1.5 1.5C10.6 18.9 5.1 13.4 5.1 6c0-.8.7-1.5 1.5-1.5z"
          stroke={stroke}
          strokeWidth="1.6"
          fill="none"
        />
      </Svg>
    );
  }

  if (kind === "linkedin") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="3"
          stroke={stroke}
          strokeWidth="1.8"
          fill="none"
        />
        <Rect x="7" y="10" width="2.4" height="6.5" fill={stroke} />
        <Circle cx="8.2" cy="7.7" r="1.2" fill={stroke} />
        <Path d="M12 10v6.5M12 12.2c.6-1.1 1.6-1.8 3-1.8 1.8 0 3 1.2 3 3.4v2.7" stroke={stroke} strokeWidth="1.8" fill="none" />
      </Svg>
    );
  }

  if (kind === "github") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path fill={stroke} d="M12 .3a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.34-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.6-2.81 5.63-5.49 5.93.43.37.81 1.1.81 2.22v3.29c0 .32.22.69.83.57A12 12 0 0 0 12 .3z" />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="7.5" stroke={stroke} strokeWidth="1.8" fill="none" />
      <Path d="M4.5 12h15M12 4.5a12.5 12.5 0 0 1 0 15M12 4.5a12.5 12.5 0 0 0 0 15" stroke={stroke} strokeWidth="1.4" fill="none" />
      <Line x1="12" y1="4.5" x2="12" y2="19.5" stroke={stroke} strokeWidth="1.4" />
    </Svg>
  );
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
    ["Web", resume.skills.web],
    ["Automation", resume.skills.automation],
    ["Mobile", resume.skills.mobile],
    ["Processes", resume.skills.processes],
    ["Databases", resume.skills.databases],
    ["Other", resume.skills.other],
  ] as const;
  const contactItems = [
    { kind: "location" as const, value: resume.personalInfo.location.trim(), href: null },
    { kind: "email" as const, value: resume.personalInfo.email.trim(), href: `mailto:${resume.personalInfo.email.trim()}` },
    { kind: "phone" as const, value: resume.personalInfo.phone.trim(), href: `tel:${resume.personalInfo.phone.replace(/[^+\d]/g, "")}` },
  ].filter((item) => item.value);
  const socialLinks = [
    { kind: "linkedin" as const, href: webLink(resume.personalInfo.linkedin) },
    { kind: "github" as const, href: webLink(resume.personalInfo.github) },
    { kind: "portfolio" as const, href: webLink(resume.personalInfo.portfolio) },
  ].filter((item) => item.href);
  const hasSkills = skillGroups.some(([, values]) => values.length > 0);

  return (
    <Document title="Modern Resume">
      <Page size="A4" style={styles.page}>
        <View style={styles.header} wrap={false}>
          <View style={styles.headerText}>
            {fullName || jobTitle ? (
              <View style={styles.titleBlock}>
                {fullName ? <Text style={[styles.name, fullName.length > 30 ? { fontSize: isCompact ? 22 : 25 } : {}]} hyphenationCallback={(word) => [word]}>{fullName}</Text> : null}
                {jobTitle ? <Text style={styles.role}>{jobTitle}</Text> : null}
              </View>
            ) : null}
            <View style={styles.contacts}>
              {contactItems.map((item) => (
                <View key={item.kind} style={styles.contactRow}>
                  <ContactIcon kind={item.kind} />
                  {item.href ? (
                    <Link src={item.href} style={[styles.contactValue, styles.link]}>{item.value}</Link>
                  ) : <Text style={styles.contactValue}>{item.value}</Text>}
                </View>
              ))}
            </View>
            {socialLinks.length > 0 ? (
              <View style={styles.socialRow}>
                {socialLinks.map((item) => (
                  <Link key={item.kind} src={item.href!} style={styles.socialLink}>
                    <ContactIcon kind={item.kind} />
                  </Link>
                ))}
              </View>
            ) : null}
          </View>
          {showPhoto ? <PdfImage src={resume.personalInfo.photoUrl.trim()} style={styles.photo} /> : null}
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
                    {webLink(item.credentialUrl) ? (
                      <Link src={webLink(item.credentialUrl)!} style={[styles.socialLink, { marginTop: 4 }]}>
                        <ContactIcon kind="portfolio" />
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
