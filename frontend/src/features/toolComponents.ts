import type { ComponentType } from "react";
import { ClassifyTool } from "@/features/ai/ClassifyTool";
import { CompareTool } from "@/features/ai/CompareTool";
import { ExtractTool as AiExtractTool } from "@/features/ai/ExtractTool";
import { SuggestFilenameTool } from "@/features/ai/SuggestFilenameTool";
import { SuggestOrderTool } from "@/features/ai/SuggestOrderTool";
import { SummarizeTool } from "@/features/ai/SummarizeTool";
import { DocxToHtmlTool } from "@/features/convert/DocxToHtmlTool";
import { DocxToPdfTool } from "@/features/convert/DocxToPdfTool";
import { DocxToTxtTool } from "@/features/convert/DocxToTxtTool";
import { GenerateDocxTool } from "@/features/convert/GenerateDocxTool";
import { ImagesToPdfTool } from "@/features/convert/ImagesToPdfTool";
import { MergeDocxTool } from "@/features/convert/MergeDocxTool";
import { PdfToDocxTool } from "@/features/convert/PdfToDocxTool";
import { TxtToDocxTool } from "@/features/convert/TxtToDocxTool";
import { TxtToPdfTool } from "@/features/convert/TxtToPdfTool";
import { ScanFlow } from "@/features/ocr/ScanFlow";
import { SearchablePdfTool } from "@/features/ocr/SearchablePdfTool";
import { CompressTool } from "@/features/pdf/CompressTool";
import { DeleteTool } from "@/features/pdf/DeleteTool";
import { ExtractTool } from "@/features/pdf/ExtractTool";
import { MergeTool } from "@/features/pdf/MergeTool";
import { ProtectTool } from "@/features/pdf/ProtectTool";
import { RearrangeTool } from "@/features/pdf/RearrangeTool";
import { RotateTool } from "@/features/pdf/RotateTool";
import { SplitTool } from "@/features/pdf/SplitTool";
import { ToImagesTool } from "@/features/pdf/ToImagesTool";
import { UnlockTool } from "@/features/pdf/UnlockTool";
import { SmartWorkflowFlow } from "@/features/workflows/SmartWorkflowFlow";
import type { Tool } from "@/lib/tools";

export type ToolComponent = ComponentType<{ tool: Tool }>;

/**
 * Maps redesigned tool IDs to their dedicated ToolPage components.
 * Tools not yet listed here fall back to the existing workspace wrapper.
 */
export const TOOL_COMPONENTS: Record<string, ToolComponent> = {
  // PDF Tools (10)
  "pdf-merge": MergeTool,
  "pdf-split": SplitTool,
  "pdf-extract": ExtractTool,
  "pdf-delete": DeleteTool,
  "pdf-rearrange": RearrangeTool,
  "pdf-rotate": RotateTool,
  "pdf-compress": CompressTool,
  "pdf-to-images": ToImagesTool,
  "pdf-protect": ProtectTool,
  "pdf-unlock": UnlockTool,
  // Convert & Word (9)
  "convert-docx-to-pdf": DocxToPdfTool,
  "convert-pdf-to-docx": PdfToDocxTool,
  "convert-docx-to-txt": DocxToTxtTool,
  "convert-docx-to-html": DocxToHtmlTool,
  "convert-txt-to-docx": TxtToDocxTool,
  "convert-txt-to-pdf": TxtToPdfTool,
  "convert-images-to-pdf": ImagesToPdfTool,
  "word-merge": MergeDocxTool,
  "word-generate": GenerateDocxTool,
  // Scan & OCR (2)
  "ocr-scan": ScanFlow,
  "ocr-searchable-pdf": SearchablePdfTool,
  // AI Assistant (6)
  "ai-summarize": SummarizeTool,
  "ai-classify": ClassifyTool,
  "ai-extract": AiExtractTool,
  "ai-suggest-filename": SuggestFilenameTool,
  "ai-compare": CompareTool,
  "ai-suggest-order": SuggestOrderTool,
  // Smart Workflows (1)
  "workflows-combine": SmartWorkflowFlow,
};
