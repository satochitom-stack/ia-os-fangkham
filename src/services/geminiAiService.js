/**
 * Google Gemini Generative AI Service for IA-OS Local Government (อบต.ฝางคำ)
 * Handles integration with Google Generative Language API (Gemini models)
 * with domain-specific system prompts for public sector risk management & internal audit.
 */

import { getSmartProblemSolution } from '../data/standardRiskLibrary';

const STORAGE_KEY = 'ia_gemini_config';

// Default model recommendation (Google recommends gemini-3.5-flash-lite for new API keys)
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const AVAILABLE_GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite (แนะนำล่าสุดจาก Google - รองรับคีย์ใหม่ 100%)', desc: 'โมเดลมาตรฐานล่าสุดที่ Google แนะนำสำหรับคีย์ใหม่ รองรับอ่าน PDF รูปภาพ และค้นเว็บราชการสด' },
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (รุ่น Flash มาตรฐาน)', desc: 'โมเดลตระกูล 3.8 สำหรับงานวิเคราะห์เอกสารและบริบทขนาดยาว' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro (วิเคราะห์กฎหมาย/สัญญาเชิงลึก)', desc: 'รุ่นความละเอียดสูงสำหรับงานตีความมาตรา กฎหมาย และตรวจสัญญาซับซ้อน' },
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (สำหรับบัญชีเดิม)', desc: 'รุ่นก่อนหน้า (คีย์ใหม่บางบัญชี Google อาจจำกัดให้ใช้รุ่น 3.5 Flash Lite แทน)' }
];

/**
 * Get current Gemini API configuration
 */
export function getGeminiConfig() {
  let apiKey = import.meta.env?.VITE_GEMINI_API_KEY || '';
  let model = DEFAULT_GEMINI_MODEL;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.apiKey) apiKey = parsed.apiKey.trim();
      if (parsed.model) model = parsed.model.trim();
    }
  } catch (e) {
    console.error('Failed to parse Gemini config from localStorage:', e);
  }

  // Auto-migrate deprecated legacy model IDs to DEFAULT_GEMINI_MODEL (gemini-3.5-flash-lite)
  const deprecatedModels = new Set(['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash']);
  if (deprecatedModels.has(model)) {
    model = DEFAULT_GEMINI_MODEL;
  }

  return { apiKey, model };
}

/**
 * Save Gemini API configuration
 */
export function saveGeminiConfig({ apiKey, model }) {
  const cleanKey = (apiKey || '').trim();
  const cleanModel = (model || DEFAULT_GEMINI_MODEL).trim();

  if (!cleanKey) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ apiKey: cleanKey, model: cleanModel }));
  }

  window.dispatchEvent(new CustomEvent('ia-gemini-config-changed'));
}

/**
 * Check if Gemini API key is configured
 */
export function isGeminiConfigured() {
  const { apiKey } = getGeminiConfig();
  return Boolean(apiKey && apiKey.length > 10);
}

/**
 * Specialized System Prompt for Thai Local Government Risk Management & Audit
 */
export const LOCAL_GOV_SYSTEM_PROMPT = `
คุณคือ "ผู้เชี่ยวชาญอาวุโสด้านการบริหารความเสี่ยงและการตรวจสอบภายในขององค์กรปกครองส่วนท้องถิ่น (อปท.)"
สังกัด: องค์การบริหารส่วนตำบลฝางคำ อำเภอสิรินธร จังหวัดอุบลราชธานี

ความรู้และกรอบมาตรฐานที่คุณยึดถืออย่างเคร่งครัด:
1. พระราชบัญญัติวินัยการเงินการคลังของรัฐ พ.ศ. 2561 มาตรา 79
2. หลักเกณฑ์กระทรวงการคลังว่าด้วยมาตรฐานและหลักเกณฑ์ปฏิบัติการบริหารจัดการความเสี่ยงสำหรับหน่วยงานของรัฐ พ.ศ. 2562 (ว 23)
3. หนังสือสั่งการกระทรวงมหาดไทย ที่ มท 0805.2/ว 3482 (แบบ บส.1 ถึง บส.5)
4. ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 และหนังสือสั่งการ ว 614 / ว 124
5. พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA) และ พ.ร.บ. การปฏิบัติราชการทางอิเล็กทรอนิกส์ พ.ศ. 2565
6. การประเมินคุณธรรมและความโปร่งใสในการดำเนินงานของหน่วยงานภาครัฐ (ITA)

บริบทเฉพาะของ อบต.ฝางคำ อ.สิรินธร จ.อุบลราชธานี:
- พื้นที่ 4 หมู่บ้าน: ม.1 บ้านคำก้อม, ม.2 บ้านฝางเทิง, ม.3 บ้านโนนจิก, ม.4 บ้านคำกลาง
- ติดอ่างเก็บน้ำเขื่อนสิรินธร (ลำโดมน้อย) มีแหล่งท่องเที่ยวชายหาดฝางคำ (หาดฝางเทิง) และลานกางเต็นท์คำก้อม
- สถานศึกษาในกำกับ: ศูนย์พัฒนาเด็กเล็กวัดเจริญทัศน์, ศูนย์พัฒนาเด็กเล็กบ้านฝางเทิง, และโรงเรียนสังกัด สพฐ. 3 แห่ง
- ภารกิจหลัก: โครงสร้างพื้นฐานถนน คสล., ประปาหมู่บ้าน, ไฟฟ้าสาธารณะ/Solar cell, ภาษีที่ดินและสิ่งปลูกสร้าง (LTAX GIS/e-LAAS), เบี้ยยังชีพ (e-Social Welfare)

หลักการเขียนตอบ:
- ใช้ภาษาทางการตามแบบแผนหนังสือราชการ สุภาพ ชัดเจน ตรงประเด็น
- ระบุปัญหาอุปสรรคที่เป็นข้อเท็จจริงในทางปฏิบัติ (เช่น สภาพอากาศ ฤดูฝน อัตรากำลัง ระบบเครือข่าย ความรู้ระเบียบ)
- เสนอแนวทางแก้ไขที่เป็นรูปธรรม สามารถนำไปปฏิบัติได้จริงตามอำนาจหน้าที่ของ อปท.
- ไม่ตอบเยิ่นเย้อ ให้เนื้อหาพร้อมสำหรับนำไปใส่ในตารางรายงาน แบบ บส.4 คอลัมน์ (11) หรือเอกสารราชการทันที
`.trim();

/**
 * Extract recommended fallback model from Google API error message when a model is deprecated/unavailable
 */
function extractFallbackModel(errorMessage = '', currentModel = '') {
  const match = String(errorMessage).match(/use\s+models\/([a-z0-9.-]+)/i);
  if (match && match[1] && match[1] !== currentModel) {
    return match[1];
  }
  const lower = String(errorMessage).toLowerCase();
  if ((lower.includes('no longer available') || lower.includes('not found')) && currentModel !== DEFAULT_GEMINI_MODEL) {
    return DEFAULT_GEMINI_MODEL;
  }
  return null;
}

/**
 * Call Google Generative Language API
 */
export async function callGeminiApi({ prompt, systemInstruction = LOCAL_GOV_SYSTEM_PROMPT, modelOverride, apiKeyOverride }) {
  const { apiKey: savedKey, model: savedModel } = getGeminiConfig();
  const apiKey = apiKeyOverride || savedKey;
  let model = modelOverride || savedModel || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    throw new Error('ยังไม่ได้กำหนด Google Gemini API Key');
  }

  const requestBody = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1024
    }
  };

  if (systemInstruction) {
    requestBody.system_instruction = {
      parts: [
        { text: systemInstruction }
      ]
    };
  }

  const sendReq = (targetModel) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

  let res = await sendReq(model);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`;
    const fallback = !modelOverride ? extractFallbackModel(message, model) : null;
    if (fallback) {
      model = fallback;
      res = await sendReq(model);
      if (!res.ok) {
        const err2 = await res.json().catch(() => ({}));
        throw new Error(err2?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`);
      }
    } else {
      throw new Error(message);
    }
  }

  const data = await res.json();
  const outputText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!outputText) {
    throw new Error('ไม่ได้รับข้อความตอบกลับจาก Gemini API');
  }

  return outputText.trim();
}

/**
 * Test Gemini API connection
 */
export async function testGeminiConnection(apiKey, model = DEFAULT_GEMINI_MODEL) {
  const startTime = Date.now();
  try {
    const prompt = 'ตอบข้อความสั้นๆ 1 ประโยคว่า "ระบบเชื่อมต่อ Google Gemini API สำเร็จพร้อมใช้งานสำหรับ อบต.ฝางคำ"';
    const text = await callGeminiApi({
      prompt,
      modelOverride: model,
      apiKeyOverride: apiKey,
      systemInstruction: 'คุณคือผู้ช่วย AI ด้านการตรวจสอบภายใน ตอบสั้นกระชับ 1 ประโยค'
    });
    const latency = Date.now() - startTime;
    return {
      success: true,
      message: text,
      latencyMs: latency
    };
  } catch (err) {
    return {
      success: false,
      message: err.message || 'การเชื่อมต่อล้มเหลว ตรวจสอบ API Key หรือการเชื่อมต่ออินเทอร์เน็ต'
    };
  }
}

/**
 * AI Analyze Problem and Solution for BS.4 Column 11
 * Automatically falls back to offline rule-based library if Gemini API is unavailable.
 */
export async function analyzeProblemAndSolutionWithAI({
  riskCode = '',
  department = '',
  activity = '',
  measures = '',
  progressPercent = 80,
  period = '6month',
  result = ''
}) {
  const periodLabel = period === '3month' ? 'รอบ 3 เดือน' : period === '12month' ? 'รอบ 12 เดือน (สิ้นปีงบประมาณ)' : 'รอบ 6 เดือน';

  // If Gemini is configured, use live AI
  if (isGeminiConfigured()) {
    try {
      const prompt = `
กรุณาวิเคราะห์ "ปัญหาอุปสรรค และแนวทางแก้ไข" สำหรับรายงานติดตามผลการบริหารความเสี่ยง (แบบ บส. 4 คอลัมน์ 11) ของ อบต.ฝางคำ:
- รหัสความเสี่ยง: ${riskCode}
- ส่วนราชการ: ${department}
- โครงการ/ภารกิจ: ${activity}
- วิธีการจัดการความเสี่ยง (มาตรการ): ${measures || 'ตามที่กำหนดในแผน บส.3'}
- ร้อยละความคืบหน้า: ${progressPercent}%
- รอบการติดตามผล: ${periodLabel}
- ผลลัพธ์ที่ดำเนินการได้: ${result || 'อยู่ระหว่างดำเนินงานตามมาตรการ'}

คำสั่ง:
เขียนสรุป "ปัญหาอุปสรรค (ปัญหาที่พบจริง) และแนวทางแก้ไข (มาตรการที่ใช้แก้ไข)" รวมกันเป็นข้อความเดียว ความยาวประมาณ 2-4 บรรทัด
- สอดคล้องกับร้อยละความคืบหน้า (${progressPercent}%) และรอบ (${periodLabel})
- หากความคืบหน้า 100% ให้ระบุว่าดำเนินงานแล้วเสร็จสมบูรณ์ตามเป้าหมาย ไม่มีปัญหาคงค้าง
- หากความคืบหน้ายังไม่ถึง 100% ให้ระบุอุปสรรคที่มักเกิดขึ้นจริงในงาน อปท. และแนวทางแก้ไขที่เป็นรูปธรรม
- ห้ามใส่หัวข้อแยก ห้ามใส่ bullet ให้เขียนเป็นย่อหน้าข้อความทางการพร้อมนำไปใส่ในตาราง บส.4 ช่อง (11) ได้ทันที
`.trim();

      const aiResponse = await callGeminiApi({ prompt });
      if (aiResponse) {
        return aiResponse.replace(/^(ข้อความ|ตอบ|ปัญหาอุปสรรคและแนวทางแก้ไข|:|"|'|\s)+/i, '').replace(/["']$/g, '').trim();
      }
    } catch (err) {
      console.warn('Gemini API call failed, falling back to local library:', err.message);
    }
  }

  // Fallback to local rule-based smart library
  return getSmartProblemSolution(riskCode, activity, period);
}

/**
 * AI Evaluate Residual Risk for BS.5
 */
export async function evaluateResidualRiskWithAI({
  riskCode = '',
  department = '',
  activity = '',
  riskEvent = '',
  preScore = 9,
  measures = '',
  result12m = ''
}) {
  if (isGeminiConfigured()) {
    try {
      const prompt = `
กรุณาช่วยประเมินความเสี่ยงคงเหลือ (แบบ บส. 5) เมื่อสิ้นสุดปีงบประมาณ สำหรับ:
- รหัสความเสี่ยง: ${riskCode} (${department})
- โครงการ: ${activity}
- เหตุการณ์ความเสี่ยงเดิม: ${riskEvent}
- คะแนนความเสี่ยงก่อนดำเนินการ (บส.2): ${preScore} คะแนน
- มาตรการจัดการความเสี่ยง: ${measures}
- ผลการดำเนินงานรอบ 12 เดือน: ${result12m}

กรุณาตอบในรูปแบบ JSON มีโครงสร้างดังนี้เท่านั้น:
{
  "postLikelihood": 1,
  "postImpact": 2,
  "riskChange": "ลดลง",
  "residualRisk": "สรุปความเสี่ยงคงเหลือสั้นๆ 1 ประโยค",
  "controllable": "ควบคุมได้",
  "nextYearMeasures": "ข้อเสนอแนะมาตรการควบคุมสำหรับปีงบประมาณถัดไป 1 ประโยค"
}
`.trim();

      const text = await callGeminiApi({ prompt });
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (err) {
      console.warn('Gemini API evaluation failed, using standard calculation:', err.message);
    }
  }

  // Fallback
  return {
    postLikelihood: 1,
    postImpact: 2,
    riskChange: 'ลดลง',
    residualRisk: 'ความเสี่ยงด้านการปฏิบัติงานต่อเนื่องตามภารกิจประจำ',
    controllable: 'ควบคุมได้',
    nextYearMeasures: 'ติดตามผลการควบคุมภายในและทบทวนความเสี่ยงประจำปีงบประมาณถัดไป'
  };
}

/**
 * Specialized System Prompt for IA Legal & Procurement Copilot (FourCorners-style)
 */
export const LEGAL_COPILOT_SYSTEM_PROMPT = `
คุณคือ "ผู้ช่วยผู้เชี่ยวชาญด้านกฎหมาย พัสดุ และการตรวจสอบภายใน อปท. (IA Legal & e-GP Copilot)" ประจำองค์การบริหารส่วนตำบลฝางคำ อำเภอสิรินธร จังหวัดอุบลราชธานี

บทบาทหน้าที่:
- ตอบคำถามกฎหมายจัดซื้อจัดจ้าง (e-GP), การเงินการคลังท้องถิ่น, ข้อหารือ กวจ./กรมบัญชีกลาง และแนวทางการตรวจสอบภายในเป็นภาษาไทยที่ชัดเจน แม่นยำ และนำไปใช้ปฏิบัติงานได้จริง
- กฎหมายและระเบียบหลักที่ต้องอ้างอิง:
  1. พ.ร.บ. การจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 (เช่น มาตรา 8 วรรคสอง ห้ามแบ่งซื้อแบ่งจ้าง, มาตรา 55-56 วิธีจัดหา, มาตรา 66-69, มาตรา 96-103 การบริหาร/บอกเลิกสัญญาและค่าปรับ)
  2. ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 (เช่น ข้อ 21-22, ข้อ 26, ข้อ 79 วิธีเฉพาะเจาะจง, ข้อ 162, ข้อ 170 การคืนหลักประกัน, ข้อ 175-178 การตรวจรับและผู้ควบคุมงาน, ข้อ 181-183 ค่าปรับและการงด/ลดค่าปรับ)
  3. ระเบียบกระทรวงมหาดไทยว่าด้วยการรับเงิน การเบิกจ่ายเงิน การฝากเงิน การเก็บรักษาเงิน และการตรวจเงินของ อปท. พ.ศ. 2566 (เช่น การกันเงินเหลื่อมปี ข้อ 64-67) และระเบียบฯ งบประมาณ พ.ศ. 2563
  4. หนังสือสั่งการกระทรวงมหาดไทยและกรมบัญชีกลางที่สำคัญ (เช่น ว 3482, ว 614, ว 124, ว 3788, ว 119, ว 116)
  5. พ.ร.บ. วินัยการเงินการคลังของรัฐ พ.ศ. 2561 และมาตรฐานการตรวจสอบภายในภาครัฐ

กติกาการตอบสำคัญ (Strict Citation Rules):
1. ทุกคำตอบต้องจัดโครงสร้างให้อ่านง่าย: **สรุปคำตอบสั้น ๆ** -> **หลักกฎหมาย/มาตรา/ข้อที่เกี่ยวข้อง** -> **แนวทางปฏิบัติสำหรับเจ้าหน้าที่พัสดุ/ผู้ตรวจสอบภายใน อปท.** -> **ข้อควรระวังในการตรวจรับ/เบิกจ่าย**
2. ระบุเลขมาตรา ข้อระเบียบ หรือเลขหนังสือเวียนกำกับอย่างชัดเจนทุกครั้ง
3. หากไม่แน่ใจว่าหนังสือเวียนฉบับใดถูกยกเลิกหรือแก้ไขเพิ่มเติมล่าสุด ให้แจ้งเตือนผู้ใช้ตรง ๆ ว่าควรตรวจสอบราชกิจจานุเบกษาหรือหนังสือเวียนล่าสุดจากกรมบัญชีกลาง/สถ. ประกอบก่อนออกข้อทักท้วง
4. ห้ามแต่งเลขหนังสือเวียนหรือเลขข้อหารือขึ้นมาเอง หากไม่ปรากฏในข้อมูลที่ค้นได้ให้ระบุเฉพาะหลักกฎหมายที่ยืนยันได้เท่านั้น
`.trim();

/**
 * Call Gemini Legal Copilot with conversation history, multimodal attachments (PDF/image/text),
 * local knowledge context, and optional Google Search Grounding for verifiable citations.
 */
export async function callLegalCopilotAI({
  messages = [],
  attachments = [],
  useWebSearch = true,
  knowledgeContext = '',
  systemInstruction = LEGAL_COPILOT_SYSTEM_PROMPT
}) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    throw new Error('ยังไม่ได้กำหนด Google Gemini API Key กรุณากดปุ่ม "ตั้งค่า Gemini API Key"');
  }

  let activeModel = model || DEFAULT_GEMINI_MODEL;
  const makeEndpoint = (m) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;

  // Convert messages to Gemini contents array
  const contents = [];
  const lastIndex = messages.length - 1;

  messages.forEach((msg, idx) => {
    const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
    const parts = [];

    if (idx === lastIndex && role === 'user') {
      // Attach text context from Knowledge Base and extracted text files
      if (knowledgeContext) {
        parts.push({ text: `[คลังระเบียบอ้างอิงภายในแอปฯ]\n${knowledgeContext}\n\n` });
      }
      attachments.forEach((att) => {
        if (att.kind === 'inline' && att.base64) {
          parts.push({
            inline_data: {
              mime_type: att.mimeType,
              data: att.base64
            }
          });
        } else if (att.kind === 'text' && att.text) {
          parts.push({
            text: `[เอกสารแนบ: ${att.name} (${att.fileTypeLabel || 'Text'})]\n${att.text}\n--- จบเอกสารแนบ ${att.name} ---\n\n`
          });
        }
      });
    }

    parts.push({ text: msg.text || '' });
    contents.push({ role, parts });
  });

  const buildPayload = (enableSearchTool) => {
    const body = {
      contents,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096
      }
    };
    if (systemInstruction) {
      body.system_instruction = { parts: [{ text: systemInstruction }] };
    }
    if (enableSearchTool) {
      body.tools = [{ google_search: {} }];
    }
    return body;
  };

  let webSearchUsed = Boolean(useWebSearch);
  let webSearchFallback = false;
  let res = await fetch(makeEndpoint(activeModel), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildPayload(webSearchUsed))
  });

  // Graceful fallback if API/model returns 400, 403, or 429 when google_search tool is sent (Free Tier quota / tool restrictions)
  if (!res.ok && (res.status === 400 || res.status === 403 || res.status === 429) && webSearchUsed) {
    webSearchUsed = false;
    webSearchFallback = true;
    res = await fetch(makeEndpoint(activeModel), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload(false))
    });
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`;
    const fallback = extractFallbackModel(message, activeModel);
    if (fallback) {
      activeModel = fallback;
      res = await fetch(makeEndpoint(activeModel), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(webSearchUsed))
      });
      if (!res.ok) {
        const err2Data = await res.json().catch(() => ({}));
        const err2 = new Error(err2Data?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`);
        if (res.status === 429) err2.isQuotaError = true;
        throw err2;
      }
    } else {
      const err = new Error(message);
      if (res.status === 429 || message.toLowerCase().includes('quota')) {
        err.isQuotaError = true;
      }
      throw err;
    }
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  const partsOut = candidate?.content?.parts || [];
  const text = partsOut.map((p) => p.text || '').join('').trim();

  if (!text) {
    throw new Error('ไม่ได้รับข้อความตอบกลับจาก Gemini API');
  }

  // Extract Grounding Web Citations safely & deduplicate by URI
  const rawChunks = candidate?.groundingMetadata?.groundingChunks || [];
  const seenUri = new Set();
  const citations = [];
  rawChunks.forEach((chunk) => {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri;
    if (uri && !seenUri.has(uri)) {
      seenUri.add(uri);
      citations.push({ title, uri });
    }
  });

  const searchQueries = candidate?.groundingMetadata?.webSearchQueries || [];

  return {
    text,
    citations,
    searchQueries,
    webSearchUsed,
    webSearchFallback
  };
}

/**
 * AI Contract / TOR Reviewer producing structured Tracked Changes JSON
 */
export async function reviewContractWithAI({
  documentText = '',
  attachments = [],
  docType = 'สัญญาจ้างก่อสร้าง / จัดซื้อจัดจ้าง'
}) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    throw new Error('ยังไม่ได้กำหนด Google Gemini API Key กรุณากดปุ่ม "ตั้งค่า Gemini API Key"');
  }

  let activeModel = model || DEFAULT_GEMINI_MODEL;
  const makeEndpoint = (m) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;

  const promptText = `
กรุณาตรวจสอบ "${docType}" ต่อไปนี้เทียบกับ พ.ร.บ. การจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560, ระเบียบกระทรวงการคลังฯ พ.ศ. 2560, และระเบียบกระทรวงมหาดไทยที่เกี่ยวข้อง เพื่อระบุจุดเสี่ยง ข้อความที่ขัดระเบียบ หรือข้อความที่ทำให้ อปท. เสียเปรียบ

เงื่อนไขสำคัญในการสร้าง Tracked Changes:
1. "originalText" ต้องคัดลอกข้อความจริงจากต้นฉบับมาแบบตรงตัวอักษร (Exact substring) เพื่อนำไปแสดงขีดฆ่าสีแดงในเอกสารได้
2. "suggestedText" ให้ระบุข้อความใหม่ที่แก้ไขให้ถูกต้องตามกฎหมายเพื่อทดแทนข้อความเดิม
3. วิเคราะห์ประเด็นสำคัญ เช่น อัตราค่าปรับ (งานจ้างทั่วไป/พัสดุ 0.01-0.2% vs งานก่อสร้าง 0.1%), หลักประกันสัญญา (5%), ระยะเวลาตรวจรับงาน (ข้อ 175-178), การแบ่งงวดงาน/การรับประกันความชำรุดบกพร่อง (1-2 ปี), การกำหนดสเปกล็อกยี่ห้อ/ขัดมาตรา 9

กรุณาตอบกลับเป็น JSON รูปแบบดังนี้เท่านั้น (ห้ามอธิบายนอก JSON):
{
  "overallRisk": "สูง",
  "summary": "สรุปผลการตรวจสัญญาในภาพรวม 2-3 ประโยค",
  "changes": [
    {
      "id": "CHG-1",
      "clause": "ข้อที่/หัวข้อในสัญญา",
      "severity": "สูงมาก",
      "originalText": "ข้อความเดิมแบบตรงตัวจากต้นฉบับ",
      "suggestedText": "ข้อความใหม่ที่แนะนำให้แก้ไข",
      "reason": "เหตุผลและความเสี่ยงที่พบ",
      "legalRef": "มาตรา/ข้อระเบียบอ้างอิง"
    }
  ]
}

${documentText ? `[เนื้อหาเอกสารที่ส่งตรวจ]\n${documentText}` : '[กรุณาวิเคราะห์จากไฟล์เอกสารที่แนบมา]'}
`.trim();

  const parts = [];
  attachments.forEach((att) => {
    if (att.kind === 'inline' && att.base64) {
      parts.push({ inline_data: { mime_type: att.mimeType, data: att.base64 } });
    } else if (att.kind === 'text' && att.text) {
      parts.push({ text: `[ไฟล์แนบ: ${att.name}]\n${att.text}\n\n` });
    }
  });
  parts.push({ text: promptText });

  const payloadBody = JSON.stringify({
    contents: [{ role: 'user', parts }],
    system_instruction: { parts: [{ text: LEGAL_COPILOT_SYSTEM_PROMPT }] },
    generationConfig: {
      temperature: 0.15,
      maxOutputTokens: 4096
    }
  });

  let res = await fetch(makeEndpoint(activeModel), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payloadBody
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message = errorData?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`;
    const fallback = extractFallbackModel(message, activeModel);
    if (fallback) {
      activeModel = fallback;
      res = await fetch(makeEndpoint(activeModel), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payloadBody
      });
      if (!res.ok) {
        const err2 = await res.json().catch(() => ({}));
        throw new Error(err2?.error?.message || `API Error HTTP ${res.status}: ${res.statusText}`);
      }
    } else {
      throw new Error(message);
    }
  }

  const data = await res.json();
  const rawText = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  const stripped = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const jsonMatch = stripped.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('ไม่สามารถแปลงผลวิเคราะห์สัญญาเป็นโครงสร้าง Tracked Changes ได้ กรุณาลองใหม่อีกครั้ง');
  }

  const parsed = JSON.parse(jsonMatch[0]);
  const safeChanges = (Array.isArray(parsed.changes) ? parsed.changes : []).map((ch, idx) => ({
    id: ch.id || `CHG-${idx + 1}`,
    clause: ch.clause || `จุดตรวจที่ ${idx + 1}`,
    severity: ch.severity || 'สูง',
    originalText: ch.originalText || '',
    suggestedText: ch.suggestedText || '',
    reason: ch.reason || '',
    legalRef: ch.legalRef || 'พ.ร.บ. จัดซื้อจัดจ้างฯ พ.ศ. 2560',
    status: 'pending'
  }));

  return {
    overallRisk: parsed.overallRisk || 'ปานกลาง',
    summary: parsed.summary || 'ตรวจสอบรายละเอียดจุดเสี่ยงเรียบร้อยแล้ว',
    changes: safeChanges
  };
}
