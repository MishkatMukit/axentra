import type { ResumeJson } from "@axentra/contracts";

export type PdfRendererPort = { renderResumePdf: (cv: ResumeJson, templateKey: string) => Promise<Buffer> };
