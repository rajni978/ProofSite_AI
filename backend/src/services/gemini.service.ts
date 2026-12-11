import type {
  AIAnalysisResult,
  AIEvidence,
  AIFindingInput,
  AIFindingKind,
  AIRiskLevel,
  AIVerificationType,
} from "../types/ai-verification";
import {
  AI_FINDING_KINDS,
  AI_RISK_LEVELS,
} from "../types/ai-verification";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_HOST = "res.cloudinary.com";
const WORK_LIMITATION =
  "Only visible photographic evidence is assessed. Hidden, completed-but-unseen, or otherwise unobservable work cannot be verified.";
const SAFETY_LIMITATION =
  "Photographs show only a limited view. An absence of detected issues does not establish that the site or work is safe.";

export interface GeminiConfiguration {
  configured: boolean;
  model: string;
  apiKey?: string;
}

interface AnalysisImage {
  url: string;
}

export function getGeminiConfiguration(
  env: NodeJS.ProcessEnv = process.env,
): GeminiConfiguration {
  const apiKey = env.GEMINI_API_KEY?.trim();
  return {
    configured: Boolean(apiKey),
    model: env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    ...(apiKey ? { apiKey } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function requiredText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new Error(`Gemini response contains an invalid ${field}`);
  }
  return value.trim();
}

function parseEvidence(value: unknown, imageCount: number): AIEvidence[] {
  if (!Array.isArray(value)) {
    throw new Error("Gemini response contains invalid evidence");
  }

  return value.map((item) => {
    if (
      !isRecord(item) ||
      !Number.isInteger(item.imageIndex) ||
      (item.imageIndex as number) < 0 ||
      (item.imageIndex as number) >= imageCount
    ) {
      throw new Error("Gemini response references invalid image evidence");
    }

    return {
      imageIndex: item.imageIndex as number,
      description: requiredText(item.description, "evidence description", 500),
    };
  });
}

function parseFinding(value: unknown, imageCount: number): AIFindingInput {
  if (!isRecord(value)) {
    throw new Error("Gemini response contains an invalid finding");
  }

  const kind = value.kind;
  const riskLevel = value.riskLevel;
  const confidence = value.confidence;

  if (!AI_FINDING_KINDS.includes(kind as AIFindingKind)) {
    throw new Error("Gemini response contains an unsupported finding kind");
  }
  if (!AI_RISK_LEVELS.includes(riskLevel as AIRiskLevel)) {
    throw new Error("Gemini response contains an unsupported risk level");
  }
  if (
    typeof confidence !== "number" ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    throw new Error("Gemini response contains an invalid confidence value");
  }

  return {
    title: requiredText(value.title, "finding title", 160),
    description: requiredText(value.description, "finding description", 2000),
    kind: kind as AIFindingKind,
    riskLevel: riskLevel as AIRiskLevel,
    confidence,
    evidence: parseEvidence(value.evidence, imageCount),
  };
}

function parseAnalysisResult(value: unknown, imageCount: number): AIAnalysisResult {
  if (!isRecord(value) || !Array.isArray(value.findings)) {
    throw new Error("Gemini response does not match the required analysis format");
  }

  const confidence = value.confidence;
  if (
    typeof confidence !== "number" ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    throw new Error("Gemini response contains an invalid confidence value");
  }
  if (!AI_RISK_LEVELS.includes(value.riskLevel as AIRiskLevel)) {
    throw new Error("Gemini response contains an unsupported risk level");
  }
  if (
    !Array.isArray(value.warnings) ||
    value.warnings.some(
      (warning) => typeof warning !== "string" || warning.length > 1000,
    )
  ) {
    throw new Error("Gemini response contains invalid warnings");
  }

  const findings = value.findings.map((finding) =>
    parseFinding(finding, imageCount),
  );
  const warnings = value.warnings.map((warning) => warning.trim()).filter(Boolean);

  return {
    summary: requiredText(value.summary, "summary", 2000),
    confidence,
    riskLevel: value.riskLevel as AIRiskLevel,
    findings,
    warnings,
  };
}

async function loadCloudinaryImage(
  image: AnalysisImage,
): Promise<{ mimeType: string; data: string }> {
  const url = new URL(image.url);
  if (url.protocol !== "https:" || url.hostname !== IMAGE_HOST) {
    throw new Error("Submission image is not hosted on the configured image service");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "error",
    });
    if (!response.ok) {
      throw new Error("Unable to load a submission image for analysis");
    }

    const mimeType = response.headers.get("content-type")?.split(";")[0];
    if (!mimeType || !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      throw new Error("Submission image format is not supported for analysis");
    }

    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
      throw new Error("Submission image exceeds the analysis size limit");
    }

    const imageBytes = Buffer.from(await response.arrayBuffer());
    if (imageBytes.length === 0 || imageBytes.length > MAX_IMAGE_BYTES) {
      throw new Error("Submission image is empty or exceeds the analysis size limit");
    }

    return { mimeType, data: imageBytes.toString("base64") };
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeSubmissionImages(input: {
  type: AIVerificationType;
  description: string;
  images: AnalysisImage[];
}): Promise<AIAnalysisResult> {
  const configuration = getGeminiConfiguration();
  if (!configuration.configured || !configuration.apiKey) {
    throw new Error("Gemini is not configured");
  }

  if (input.images.length === 0) {
    throw new Error("At least one submission image is required for analysis");
  }

  const images = await Promise.all(input.images.map(loadCloudinaryImage));
  const focus =
    input.type === "PROOF_OF_WORK"
      ? "Assess only whether visible features of these photographs support the submitted work description. Do not claim that hidden, unobservable, or merely reported work has been verified."
      : "Assess only visible safety equipment and conditions. Separate direct visible observations, possible concerns, and items that cannot be verified. Never state or imply that a site is safe.";
  const prompt = [
    "You are an evidence-limited construction photograph review assistant. Your output is advisory and must always require an Admin to review.",
    focus,
    `Submitted work description: ${input.description}`,
    "Do not infer facts that are not visible. Do not make approval, rejection, compliance, or site-safety decisions.",
    "Return only JSON with keys summary, confidence (0 to 1), riskLevel (LOW, MEDIUM, HIGH, UNKNOWN), findings, warnings.",
    "Each finding must have title, description, kind (VISIBLE_OBSERVATION, POSSIBLE_CONCERN, NOT_VERIFIABLE), riskLevel, confidence (0 to 1), and evidence array. Each evidence item must have imageIndex (zero-based) and description.",
    "Use NOT_VERIFIABLE for work or safety requirements that cannot be established from the supplied views. Do not turn missing visual evidence into a confirmed violation.",
    "Images follow in order and their zero-based indexes are their evidence indexes.",
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(configuration.model)}:generateContent?key=${encodeURIComponent(configuration.apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                ...images.map((image) => ({
                  inlineData: {
                    mimeType: image.mimeType,
                    data: image.data,
                  },
                })),
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Gemini returned HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.candidates)) {
      throw new Error("Gemini returned an invalid response");
    }
    const candidate = payload.candidates[0];
    const parts =
      isRecord(candidate) && isRecord(candidate.content) &&
      Array.isArray(candidate.content.parts)
        ? candidate.content.parts
        : [];
    const textPart = parts.find(
      (part) => isRecord(part) && typeof part.text === "string",
    );
    if (!isRecord(textPart) || typeof textPart.text !== "string") {
      throw new Error("Gemini response did not contain analysis JSON");
    }

    const result = parseAnalysisResult(
      JSON.parse(textPart.text) as unknown,
      images.length,
    );
    const requiredLimitation =
      input.type === "SAFETY" ? SAFETY_LIMITATION : WORK_LIMITATION;

    if (!result.warnings.includes(requiredLimitation)) {
      result.warnings.push(requiredLimitation);
    }
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
