import React from "react";
import { TemplateForm } from "../TemplateForm";

// Default export required by Next.js App Router route convention (exempt from
// the named-exports-only rule in code_guidelines.md; named exports fail build).
export default function NewTemplatePage() {
  return <TemplateForm isEdit={false} />;
}
