import { describe, expect, it } from "vitest";
import { reactPdfRenderer } from "./react-pdf.adapter.js";

describe("reactPdfRenderer", () => {
  it("renders a real-text PDF (standard font objects, not images)", async () => {
    const pdf = await reactPdfRenderer.renderResumePdf(
      {
        basics: { fullName: "Ada Lovelace", email: "ada@example.com", phone: "", location: "London", links: [{ label: "GitHub", url: "https://github.com/ada" }] },
        summary: "Engineer.",
        skills: [{ category: "Backend", items: ["Node.js", "C++"] }],
        experience: [{ id: "e1", company: "Acme", role: "Engineer", startDate: "2024-01", endDate: "Present", bullets: [{ bulletId: "b1", text: "Built APIs" }] }],
        projects: [{ id: "p1", name: "Axentra", techStack: ["TypeScript"], bullets: [] }],
        education: [{ institution: "Uni", degree: "BSc", graduationDate: "2023" }],
      },
      "ats-clean-v1",
    );
    const raw = pdf.toString("latin1");
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).toMatch(/\/BaseFont \/Helvetica/);
    expect(raw).not.toMatch(/\/Subtype \/Image/);
  }, 20_000);
});
