"use client";

import { useId } from "react";
import { HelperText, Label, Select } from "@/components/ui/FormFields";

export const OCR_LANGUAGES = [
  { code: "eng", name: "English" },
  { code: "fra", name: "French" },
  { code: "deu", name: "German" },
  { code: "spa", name: "Spanish" },
  { code: "por", name: "Portuguese" },
  { code: "ita", name: "Italian" },
] as const;

export interface LanguageSelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function LanguageSelect({
  value,
  onChange,
  disabled = false,
}: LanguageSelectProps) {
  const id = useId();
  const helpId = useId();

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Document language</Label>
      <Select
        id={id}
        value={value}
        disabled={disabled}
        describedById={helpId}
        onChange={(e) => onChange(e.target.value)}
      >
        {OCR_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.name}
          </option>
        ))}
      </Select>
      <HelperText id={helpId}>
        Choose the main language printed on your document.
      </HelperText>
    </div>
  );
}
