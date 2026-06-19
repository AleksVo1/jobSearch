import {
  Document,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

import type { ResumeBuilderData } from "@/features/resume-builder/types";

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 40,
    paddingHorizontal: 38,
    fontSize: 10.5,
    fontFamily: "Helvetica",
    color: "#0f172a",
    lineHeight: 1.45,
  },
  header: {
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
  },
  name: {
    fontSize: 22,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  jobTitle: {
    fontSize: 11.5,
    marginBottom: 6,
  },
  contactRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  contactText: {
    fontSize: 9.5,
    color: "#334155",
  },
  section: {
    marginTop: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    color: "#475569",
    paddingBottom: 4,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    fontFamily: "Helvetica-Bold",
  },
  paragraph: {
    fontSize: 10.5,
  },
  groupedBlock: {
    marginBottom: 5,
  },
  groupedLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
  },
  listLine: {
    marginTop: 2,
  },
  itemBlock: {
    marginBottom: 8,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 2,
  },
  itemTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
  },
  itemMeta: {
    fontSize: 9.5,
    color: "#475569",
  },
  bullet: {
    flexDirection: "row",
    gap: 6,
    marginTop: 2,
  },
  bulletDot: {
    width: 8,
    fontSize: 10,
  },
  bulletText: {
    flex: 1,
  },
  link: {
    color: "#0f172a",
    textDecoration: "none",
  },
});

function joinParts(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean).join(" | ");
}

export function ResumeBuilderPdfDocument({
  resume,
}: {
  resume: ResumeBuilderData;
}) {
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
          <Text style={styles.paragraph}>
            {resume.summary.trim() ||
              "Add a short QA-focused summary in the editor to generate the final ATS resume content."}
          </Text>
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
          {resume.workExperience.length > 0 ? (
            resume.workExperience.map((item) => (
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

        {resume.certifications.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {resume.certifications.map((item) => (
              <Text key={item.id} style={styles.listLine}>
                {joinParts([item.name, item.issuer, item.date])}
              </Text>
            ))}
          </View>
        ) : null}

        {resume.projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Projects</Text>
            {resume.projects.map((item) => (
              <View key={item.id} style={styles.itemBlock}>
                <Text style={styles.itemTitle}>{joinParts([item.name, item.role])}</Text>
                {item.description ? (
                  <Text style={styles.paragraph}>{item.description}</Text>
                ) : null}
                {item.technologies.length > 0 ? (
                  <Text style={styles.itemMeta}>{item.technologies.join(", ")}</Text>
                ) : null}
                {item.url ? (
                  <Link src={item.url} style={styles.link}>
                    {item.url}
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
