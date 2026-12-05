import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// 기본 모델 하나(안정 버전)를 쓰고, 일시 장애(503 등)일 때만 가벼운 모델로 한 번 더 시도합니다.
const GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash-lite"];
const MODEL_TIMEOUT_MS = 45000;

// 단어 추출은 깊은 추론이 필요 없으므로 생각(thinking)을 최소화해
// 응답 속도를 높이고, 추론 문장이 JSON 필드에 섞여 들어오는 것을 막습니다.
const FAST_THINKING = { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };

const OUTPUT_RULES = `
[출력 형식 규칙 - 반드시 지킬 것]
- 이미지에 보이는 학습 대상 단어는 빠짐없이 모두 추출하세요 (최대 30개).
- 각 필드에는 값만 적으세요. 설명, 메모, 판단 과정, 지시문을 필드에 절대 쓰지 마세요.
- pos는 "명사", "동사", "형용사", "부사", "전치사", "접속사", "대명사", "감탄사", "숙어" 중 하나만 적으세요.
- 같은 단어를 중복해서 넣지 마세요.
`;

// 단어 목록에서 빼는 관사(영어)와 조사·어미(일본어)
const EXCLUDED_WORDS = new Set([
  "the", "a", "an",
  "は", "が", "を", "に", "で", "と", "へ", "も", "の", "から", "まで", "よ", "ね", "です", "ます",
]);

// AI가 품사 칸에 다른 내용을 쓰지 못하도록 고를 수 있는 값을 고정합니다.
const POS_ENUM = ["명사", "동사", "형용사", "부사", "전치사", "접속사", "대명사", "감탄사", "숙어", "조동사"];

const ALLOWED_POS = ["명사", "동사", "형용사", "부사", "전치사", "접속사", "대명사", "감탄사", "숙어", "조동사", "관사", "조사"];

function cleanText(value: any, maxLen: number): string {
  if (typeof value !== "string") return "";
  const t = value.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
  return t.length > maxLen ? "" : t;
}

function cleanPos(value: any): string {
  const t = cleanText(value, 200);
  if (!t) return "";
  if (ALLOWED_POS.includes(t)) return t;
  // "명사 ..."처럼 앞부분에 품사가 있으면 그것만 남기고, 아니면 비워 둡니다(나중에 AI 보완으로 채움).
  const ABBR: Record<string, string> = { "n.": "명사", "v.": "동사", "adj.": "형용사", "adv.": "부사", "prep.": "전치사", "conj.": "접속사", "pron.": "대명사", "int.": "감탄사" };
  if (ABBR[t.toLowerCase()]) return ABBR[t.toLowerCase()];
  const found = ALLOWED_POS.find((p) => t.startsWith(p));
  return found || (t.length <= 10 ? t : "");
}

// AI 응답을 정리: 이상한 값 제거, 길이 제한, 중복 제거
function sanitizeWords(raw: any, keepId = false): any[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: any[] = [];
  for (const w of raw) {
    if (!w || typeof w !== "object") continue;
    const english = cleanText(w.english, 80);
    const korean = cleanText(w.korean, 80);
    if (!english) continue; // 뜻이 비어 있어도 버리지 않고 나중에 AI 보완으로 채웁니다.
    if (EXCLUDED_WORDS.has(english.toLowerCase())) continue; // 관사·조사 제외
    const key = english.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const item: any = {
      english,
      korean,
      pos: cleanPos(w.pos),
      phonetic: cleanText(w.phonetic, 60),
      exampleEn: cleanText(w.exampleEn, 300),
      exampleKo: cleanText(w.exampleKo, 300),
    };
    if (keepId && w.id) item.id = String(w.id);
    out.push(item);
  }
  return out;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Body parser with larger payload limit for base64 images
  app.use(express.json({ limit: "15mb" }));

  // Render는 프록시 뒤에서 동작하므로 실제 접속자 IP를 읽도록 설정
  app.set("trust proxy", 1);

  // ===== AI 호출 제한 (비용 보호) =====
  // DAILY_API_LIMIT: 앱 전체 하루 최대 AI 호출 수 (한국 시간 자정에 초기화)
  // PER_USER_DAILY_LIMIT: 접속자(IP) 1명당 하루 최대 AI 호출 수
  // Render 환경변수로 숫자를 바꿀 수 있습니다.
  const DAILY_API_LIMIT = Number(process.env.DAILY_API_LIMIT) || 200;
  const PER_USER_DAILY_LIMIT = Number(process.env.PER_USER_DAILY_LIMIT) || 40;
  const usage = { day: "", total: 0, perUser: new Map<string, number>() };

  const todayKST = () =>
    new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const aiLimiter = (req: any, res: any, next: any) => {
    const today = todayKST();
    if (usage.day !== today) {
      usage.day = today;
      usage.total = 0;
      usage.perUser.clear();
    }
    const ip = String(req.ip || "unknown");
    const userCount = usage.perUser.get(ip) || 0;

    if (usage.total >= DAILY_API_LIMIT) {
      return res.status(429).json({
        success: false,
        error: "오늘 사용할 수 있는 AI 분석 횟수가 모두 소진되었습니다. 내일 다시 이용해 주세요.",
      });
    }
    if (userCount >= PER_USER_DAILY_LIMIT) {
      return res.status(429).json({
        success: false,
        error: `오늘 AI 분석은 1인당 ${PER_USER_DAILY_LIMIT}회까지 가능합니다. 내일 다시 이용해 주세요.`,
      });
    }
    usage.total += 1;
    usage.perUser.set(ip, userCount + 1);
    next();
  };

  // 현재 사용량 확인용 (관리용)
  app.get("/api/usage", (_req: any, res: any) => {
    if (usage.day !== todayKST()) return res.json({ day: todayKST(), total: 0, limit: DAILY_API_LIMIT });
    res.json({ day: usage.day, total: usage.total, limit: DAILY_API_LIMIT, perUserLimit: PER_USER_DAILY_LIMIT });
  });

  // API Endpoint: Analyze Image with Gemini AI OCR
  app.post("/api/analyze-image", aiLimiter, async (req, res) => {
    try {
      const { imageBase64, mimeType, languageMode } = req.body;
      const isJapanese = languageMode === "ja";

      if (!imageBase64) {
        return res.status(400).json({ success: false, error: "이미지 데이터가 전달되지 않았습니다." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          success: false,
          error: "GEMINI_API_KEY 설정이 되어있지 않습니다. Secrets 패널을 확인해주세요.",
        });
      }

      // Initialize Gemini SDK with telemetry header
      const genAIClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      // Extract clean base64 data regardless of data URL format
      let cleanBase64 = imageBase64;
      let detectedMimeType = mimeType || "image/jpeg";

      if (typeof imageBase64 === "string" && imageBase64.includes(",")) {
        const parts = imageBase64.split(",");
        cleanBase64 = parts[1];
        const match = parts[0].match(/data:([^;]+)/);
        if (match && match[1]) {
          detectedMimeType = match[1];
        }
      }

      // Candidate models in order of priority to guard against 503 high demand spikes
      const CANDIDATE_MODELS = GEMINI_MODELS;

      const promptText = isJapanese
        ? `
당신은 최고의 일본어-한국어 단어장 추출 전문가입니다. 제공된 이미지를 면밀히 분석하여 플래시카드로 학습할 수 있는 일본어 단어와 한국어 뜻 목록을 추출하세요.

[추출 기준]
1. 최우선 (텍스트/OCR 인식):
   - 이미지에 인쇄되거나 손글씨로 적힌 일본어 단어, 숙어, 문장, 간판, 메뉴판, 책, 단어장, 시험지 텍스트가 있다면 이를 최우선으로 스캔하여 단어 목록으로 추출하세요.
   - 단어와 함께 한국어 번역 뜻이 교재에 적혀 있다면 해당 뜻을 정확히 매칭하세요.
2. 보완 (사물/상황 사진 인식):
   - 만약 이미지에 적힌 글자가 없거나, 사물/풍경/상황/음식/일러스트 사진인 경우, 이미지에 묘사된 대표적인 사물, 행동, 개념, 배경과 관련된 유용한 핵심 일본어 단어(5~15개)를 작성하세요.
3. 기본형(사전형) 변환:
   - 동사·형용사가 활용된 형태(ます형, た형, て형, ない형, 과거형 등)로 적혀 있으면 사전에 실리는 기본형으로 바꿔 추출하세요.
     예: 食べました → たべる (食べる), 行って → いく (行く), 楽しかった → たのしい (楽しい), 静かでした → しずか (静か)
   - 문장 속 단어도 조사·어미를 떼고 기본형 단어만 추출하세요.
4. 한국어 뜻 자동 생성:
   - 이미지에 일본어만 있고 한국어 뜻이 없어도 korean 필드를 절대 비우지 말고, 가장 자연스럽고 대표적인 한국어 뜻을 직접 작성하세요.
   - 한국어 뜻은 기본형 기준으로 작성하세요 (예: 食べる → "먹다").
5. 빠짐없이 추출 (단, 조사·어미 제외):
   - 문장 속 단어는 쉬운 기본 단어도 학습 대상이므로 빠짐없이 모두 추출하세요.
   - 단, 조사(は, が, を, に, で, と, へ, も, の, から, まで, よ, ね 등)와 です·ます 같은 문장 끝 어미는 추출하지 마세요.
   - 같은 단어가 여러 번 나오면 한 번만 넣으세요.

[필드 작성 규칙]
1. english (일본어 단어 표기):
   - 한자가 포함된 단어: "가나 (한자)" 표기 (예: "りんご (林檎)", "やくそく (約束)", "たのしい (楽しい)")
   - 가타카나 및 외래어: 가타카나만 표기 (예: "カメラ", "コーヒー")
   - 순수 히라가나: 히라가나만 표기
2. korean: 정확하고 자연스러운 한국어 번역 뜻 (예: "약속", "즐겁다")
3. pos: 품사 (명사, 동사, 형용사, 부사 등)
${OUTPUT_RULES}`
        : `
당신은 최고의 영어-한국어 단어장 추출 전문가입니다. 제공된 이미지를 면밀히 분석하여 플래시카드로 학습할 수 있는 영어 단어와 한국어 뜻 목록을 추출하세요.

[추출 기준]
1. 최우선 (텍스트/OCR 인식):
   - 이미지에 인쇄되거나 손글씨로 적힌 영어 단어, 숙어, 문장, 간판, 책, 단어장, 시험지, 필기 노트 텍스트가 있다면 이를 최우선으로 스캔하여 단어 목록으로 추출하세요.
   - 단어와 함께 한국어 번역 뜻이 교재에 적혀 있다면 해당 뜻을 정확히 매칭하세요.
2. 보완 (사물/상황 사진 인식):
   - 만약 이미지에 적힌 글자가 없거나, 사물/풍경/상황/음식/일러스트 사진인 경우, 이미지에 묘사된 대표적인 사물, 행동, 개념, 배경과 관련된 유용한 핵심 영어 단어(5~15개)를 작성하세요.
3. 기본형(원형) 변환:
   - 변형된 단어는 사전에 실리는 기본형으로 바꿔 추출하세요.
     예: went/gone/going → go, studied → study, children → child, mice → mouse, better → good, happiest → happy
   - 고유명사나 기본형 자체가 별도 표제어인 단어(예: news, glasses(안경), interested(형용사))는 그대로 두세요.
4. 한국어 뜻 자동 생성:
   - 이미지에 영어만 있고 한국어 뜻이 없어도 korean 필드를 절대 비우지 말고, 가장 자연스럽고 대표적인 한국어 뜻을 직접 작성하세요.
   - 한국어 뜻은 기본형 기준으로 작성하세요 (예: go → "가다").
5. 빠짐없이 추출 (단, 관사 제외):
   - 문장 속 단어는 쉬운 기본 단어(예: go, she, with, have)도 학습 대상이므로 빠짐없이 모두 추출하세요.
   - 단, 관사 the, a, an은 추출하지 마세요.
   - 같은 단어가 여러 번 나오면 한 번만 넣으세요.

[필드 작성 규칙]
1. english: 순수 영단어 (번호나 특수문자 제외)
2. korean: 정확하고 자연스러운 한국어 번역 뜻
3. pos: 품사 (명사, 동사, 형용사, 부사 등)
${OUTPUT_RULES}`;

      let responseText = "";
      let lastError: any = null;

      for (const modelName of CANDIDATE_MODELS) {
        try {
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("TIMEOUT")), MODEL_TIMEOUT_MS)
          );

          const geminiCall = genAIClient.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    data: cleanBase64,
                    mimeType: detectedMimeType,
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
            config: {
              ...FAST_THINKING,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.ARRAY,
                description: isJapanese
                  ? "추출된 일본어 단어 목록 (최대 30개)"
                  : "추출된 영어 단어 목록 (최대 30개)",
                items: {
                  type: Type.OBJECT,
                  // 사진 인식 단계에서는 단어·뜻·품사만 받습니다.
                  // (발음·예문은 '플래시카드 만들기' 때 AI 보완이 채웁니다.)
                  properties: {
                    english: { type: Type.STRING, description: "기본형 단어 하나 (설명 금지)" },
                    korean: { type: Type.STRING, description: "짧은 한국어 뜻 (설명 금지)" },
                    pos: { type: Type.STRING, enum: POS_ENUM },
                  },
                  required: ["english", "korean", "pos"],
                },
              },
            },
          });

          const response: any = await Promise.race([geminiCall, timeoutPromise]);
          if (response && response.text) {
            responseText = response.text;
            break;
          }
        } catch (e: any) {
          lastError = e;
          console.warn(`Model ${modelName} analysis attempt failed:`, e?.message || e);
          continue;
        }
      }

      if (!responseText) {
        if (lastError?.message === "TIMEOUT") {
          return res.status(408).json({
            success: false,
            error: "스캔 시간이 초과되었습니다. 다시 시도해 주세요.",
          });
        }
        if (lastError?.message?.includes("503") || lastError?.message?.includes("high demand")) {
          return res.status(503).json({
            success: false,
            error: "AI 서비스 사용량이 급증하여 응답이 지연되었습니다. 잠시 후 다시 시도해 주세요.",
          });
        }
        return res.status(500).json({
          success: false,
          error: isJapanese
            ? "이미지에서 일본어 단어를 찾을 수 없습니다. 더 선명한 이미지를 올려주세요."
            : "이미지에서 영어 단어를 찾을 수 없습니다. 더 선명한 이미지를 올려주세요.",
        });
      }

      const wordsData = JSON.parse(responseText);
      console.log(`OCR raw words: ${Array.isArray(wordsData) ? wordsData.length : "not-array"}`);

      return res.json({
        success: true,
        words: sanitizeWords(wordsData),
      });
    } catch (err: any) {
      console.warn("Gemini Image Analysis General Error:", err?.message || err);
      return res.status(500).json({
        success: false,
        error: "이미지 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      });
    }
  });

  // API Endpoint: AI Auto-Enrich Word Details (POS, Phonetic, Examples)
  app.post("/api/enrich-words", aiLimiter, async (req, res) => {
    try {
      const { words, languageMode } = req.body;
      const isJapanese = languageMode === "ja";

      if (!words || !Array.isArray(words) || words.length === 0) {
        return res.status(400).json({ success: false, error: "단어 목록이 전달되지 않았습니다." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          success: false,
          error: "GEMINI_API_KEY가 설정되지 않았습니다.",
        });
      }

      const genAIClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const promptText = isJapanese
        ? `
다음 일본어 단어 및 한국어 뜻 목록에 대해, 부족하거나 누락된 한국어 뜻(korean), 품사(pos), 영문 알파벳/로마지 발음기호(phonetic: 예: [ringo], [yakusoku]), 일본어 예문(exampleEn), 한국어 예문(exampleKo)을 완벽하게 완성하여 전달해주세요.
만약 한국어 뜻(korean)이 비어있거나 부족한 경우, 일본어 단어(english)의 가장 자연스럽고 대표적인 한국어 번역 뜻을 작성해 주세요.
만약 일부 품사나 예문이 이미 채워져 있다면 유효한 부분은 유지하고, 비어있는 항목은 자연스럽고 유용한 고품질 내용으로 작성해 주세요.

★ 매우 중요한 일본어 단어(english 필드) 표기 규칙:
english 필드의 일본어 단어가 한자만 있거나 "한자 (가나)" 형식인 경우, 반드시 히라가나/카타카나 표기 뒤에 괄호를 넣고 그 안에 한자 표기를 병기하는 표준 형식("가나 (한자)")으로 english 필드 값을 정리해 주세요.
예시: "りんご (林檎)", "やくそく (約束)", "たのしい (楽しい)", "べんり (便利)"

pos(품사)는 반드시 한국어로 "명사", "동사", "형용사", "부사", "전치사", "접속사", "대명사", "감탄사", "숙어" 중 하나만 적으세요 (n., v. 같은 약어 금지). 각 필드에는 값만 적고 설명은 넣지 마세요.

입력된 단어 목록:
${JSON.stringify(
  words.map((w: any) => ({
    id: w.id,
    english: w.english,
    korean: w.korean || "",
    pos: w.pos || "",
    phonetic: w.phonetic || "",
    exampleEn: w.exampleEn || "",
    exampleKo: w.exampleKo || "",
  }))
)}
`
        : `
다음 영단어 및 한국어 뜻 목록에 대해, 부족하거나 누락된 한국어 뜻(korean), 품사(pos), 발음기호(phonetic), 영어 예문(exampleEn), 한국어 예문(exampleKo)을 완벽하게 완성하여 전달해주세요.
만약 한국어 뜻(korean)이 비어있거나 부족한 경우, 영단어(english)의 가장 자연스럽고 대표적인 한국어 번역 뜻을 작성해 주세요.
만약 일부 품사나 예문이 이미 채워져 있다면 유효한 부분은 유지하고, 비어있는 항목은 자연스럽고 유용한 고품질 내용으로 작성해 주세요.

pos(품사)는 반드시 한국어로 "명사", "동사", "형용사", "부사", "전치사", "접속사", "대명사", "감탄사", "숙어" 중 하나만 적으세요 (n., v. 같은 약어 금지). 각 필드에는 값만 적고 설명은 넣지 마세요.

입력된 단어 목록:
${JSON.stringify(
  words.map((w: any) => ({
    id: w.id,
    english: w.english,
    korean: w.korean || "",
    pos: w.pos || "",
    phonetic: w.phonetic || "",
    exampleEn: w.exampleEn || "",
    exampleKo: w.exampleKo || "",
  }))
)}
`;

      const CANDIDATE_MODELS = GEMINI_MODELS;

      let responseText = "";
      let lastEnrichError: any = null;

      for (const modelName of CANDIDATE_MODELS) {
        try {
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("TIMEOUT")), MODEL_TIMEOUT_MS)
          );

          const geminiCall = genAIClient.models.generateContent({
            model: modelName,
            contents: promptText,
            config: {
              ...FAST_THINKING,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.ARRAY,
                description: isJapanese ? "보완 및 완성된 일본어 단어 목록" : "보완 및 완성된 영단어 목록",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    english: { type: Type.STRING },
                    korean: { type: Type.STRING },
                    pos: { type: Type.STRING, enum: POS_ENUM },
                    phonetic: { type: Type.STRING },
                    exampleEn: { type: Type.STRING },
                    exampleKo: { type: Type.STRING },
                  },
                  required: ["id", "english", "korean", "pos", "phonetic", "exampleEn", "exampleKo"],
                },
              },
            },
          });

          const response: any = await Promise.race([geminiCall, timeoutPromise]);
          if (response && response.text) {
            responseText = response.text;
            break;
          }
        } catch (e: any) {
          lastEnrichError = e;
          console.warn(`Model ${modelName} enrichment attempt failed:`, e?.message || e);
          continue;
        }
      }

      if (!responseText) {
        throw new Error(lastEnrichError?.message || "Gemini API 응답이 비어있습니다.");
      }

      const enrichedWords = JSON.parse(responseText);

      return res.json({
        success: true,
        words: sanitizeWords(enrichedWords, true),
      });
    } catch (err: any) {
      console.error("Gemini Word Enrichment Error:", err);
      return res.status(500).json({
        success: false,
        error: err?.message || "단어 정보 보완 중 오류가 발생했습니다.",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
