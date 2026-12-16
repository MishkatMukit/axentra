import type { ResumeJson } from "@axentra/contracts";
import { Document, Link, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { createElement as h, type ReactElement } from "react";
import type { PdfRendererPort } from "./pdf.port.js";

// Single column, real text, standard font: what ATS parsers read best (spec section 8).
// shortcut: built-in Helvetica only covers Latin-1; register a Unicode font (e.g. Noto Sans) when non-Latin names or text appear.
const s = StyleSheet.create({
  page: { padding: 40, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.35, color: "#111" },
  name: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  contact: { marginTop: 2, color: "#444" },
  heading: { marginTop: 12, marginBottom: 4, fontSize: 11, fontFamily: "Helvetica-Bold", borderBottomWidth: 0.5, borderBottomColor: "#999", paddingBottom: 2 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  bold: { fontFamily: "Helvetica-Bold" },
  bullet: { flexDirection: "row", marginLeft: 8 },
  entry: { marginBottom: 6 },
});

const section = (title: string, children: ReactElement[]) =>
  children.length ? h(View, { key: title }, h(Text, { style: s.heading }, title.toUpperCase()), ...children) : null;

const bullets = (items: { bulletId: string; text: string }[]) =>
  items.map((b) => h(View, { key: b.bulletId, style: s.bullet }, h(Text, null, "•  "), h(Text, { style: { flex: 1 } }, b.text)));

const ResumeDocument = (cv: ResumeJson) =>
  h(
    Document,
    { title: `${cv.basics.fullName} - Resume`, author: cv.basics.fullName },
    h(
      Page,
      { size: "A4", style: s.page },
      h(Text, { style: s.name }, cv.basics.fullName),
      h(
        Text,
        { style: s.contact },
        [cv.basics.email, cv.basics.phone, cv.basics.location].filter(Boolean).join("  |  "),
      ),
      cv.basics.links.length
        ? h(Text, { style: s.contact }, ...cv.basics.links.flatMap((l, i) => [i ? "  |  " : "", h(Link, { key: l.url, src: l.url }, `${l.label}: ${l.url}`)]))
        : null,
      section("Summary", cv.summary ? [h(Text, { key: "summary" }, cv.summary)] : []),
      section("Skills", cv.skills.map((g) => h(Text, { key: g.category }, h(Text, { style: s.bold }, `${g.category}: `), g.items.join(", ")))),
      section(
        "Experience",
        cv.experience.map((e) =>
          h(
            View,
            { key: e.id, style: s.entry, wrap: false },
            h(View, { style: s.row }, h(Text, { style: s.bold }, `${e.role}, ${e.company}`), h(Text, null, `${e.startDate} - ${e.endDate}`)),
            ...bullets(e.bullets),
          ),
        ),
      ),
      section(
        "Projects",
        cv.projects.map((p) =>
          h(
            View,
            { key: p.id, style: s.entry, wrap: false },
            h(Text, null, h(Text, { style: s.bold }, p.name), p.techStack.length ? ` (${p.techStack.join(", ")})` : ""),
            ...bullets(p.bullets),
          ),
        ),
      ),
      section(
        "Education",
        cv.education.map((e, i) =>
          h(View, { key: `edu-${i}`, style: s.row }, h(Text, null, h(Text, { style: s.bold }, e.institution), `, ${e.degree}`), h(Text, null, e.graduationDate)),
        ),
      ),
    ),
  );

// Only one template exists so far ("ats-clean-v1")
export const reactPdfRenderer: PdfRendererPort = {
  renderResumePdf: (cv) => renderToBuffer(ResumeDocument(cv)),
};
