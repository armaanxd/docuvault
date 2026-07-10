import pdfParse from "pdf-parse";

  export async function extractPdfText(buffer: Buffer): Promise<string> {
    const data = await pdfParse(buffer);

    if (!data.text || data.text.trim().length === 0) {
      throw new Error("No readable text found in this PDF.");
    }

    return data.text;
  }
  