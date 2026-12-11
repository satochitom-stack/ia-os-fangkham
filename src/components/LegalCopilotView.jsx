import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Scale,
  MessageSquareText,
  FileUp,
  FileCheck2,
  Send,
  Globe,
  Sparkles,
  Key,
  CheckCircle2,
  Copy,
  ExternalLink,
  Trash2,
  X,
  Check,
  Download,
  FileText,
  Loader2,
  BookOpen,
  FileSignature,
  ShieldAlert,
  RotateCcw,
  CheckCheck
} from 'lucide-react';
import GeminiConfigModal from './GeminiConfigModal';
import {
  isGeminiConfigured,
  getGeminiConfig,
  callLegalCopilotAI,
  reviewContractWithAI
} from '../services/geminiAiService';
import {
  extractFileForGemini,
  formatFileSize,
  MAX_FILES,
  MAX_FILE_SIZE_MB
} from '../utils/documentExtractors';

const QUICK_LEGAL_QUESTIONS = [
  'งานวงเงินไม่เกิน 500,000 บาท ต้องใช้วิธีเฉพาะเจาะจงเท่านั้นไหม?',
  'ของไม่ตรงสเปก กรรมการตรวจรับสามารถตรวจรับได้หรือไม่?',
  'บอกเลิกสัญญาแล้ว การคิดค่าปรับและริบหลักประกันทำอย่างไร?',
  'การกันเงินไว้เบิกเหลื่อมปีตามระเบียบ มท. 2566 ต้องทำอย่างไร?',
  'เกณฑ์การแบ่งซื้อแบ่งจ้าง ตามมาตรา 8 วรรคสอง พ.ร.บ. 2560 พิจารณาอย่างไร?'
];

const DOC_QA_QUICK_PROMPTS = [
  'สรุปสาระสำคัญและสิ่งที่ อปท. ต้องปฏิบัติจากเอกสารนี้',
  'ตรวจสอบว่าหนังสือเวียนหรือหลักเกณฑ์นี้มีจุดใดที่ต้องระวังหรือขัดระเบียบหรือไม่',
  'วิเคราะห์จุดเสี่ยงและประเด็นที่ขัด พ.ร.บ. จัดซื้อจัดจ้างฯ พ.ศ. 2560',
  'สกัดรายการเอกสารหลักฐานที่หน่วยตรวจสอบภายในควรขอตรวจ (PBC)'
];

const SAMPLE_CONTRACT_TEXT = `สัญญาจ้างก่อสร้างถนนคอนกรีตเสริมเหล็ก สายทางบ้านฝางคำ หมู่ที่ 2
ทำที่ องค์การบริหารส่วนตำบลฝางคำ อำเภอสิรินธร จังหวัดอุบลราชธานี

ข้อ 1. ตกลงจ้างและราคาค่าจ้าง
ผู้ว่าจ้างตกลงจ้างและผู้รับจ้างตกลงรับจ้างก่อสร้างถนน คสล. วงเงินค่าจ้างทั้งสิ้น 495,000 บาท (สี่แสนเก้าหมื่นห้าพันบาทถ้วน) โดยวิธีเฉพาะเจาะจง

ข้อ 2. หลักประกันสัญญา
ในวันทำสัญญานี้ ผู้รับจ้างได้นำหลักประกันเป็นเงินสดจำนวน 10,000 บาท (คิดเป็นร้อยละ 2 ของราคาค่าจ้าง) มามอบไว้แก่ผู้ว่าจ้าง และผู้ว่าจ้างจะคืนให้ทันทีในวันตรวจรับงานงวดสุดท้าย

ข้อ 3. กำหนดเวลาส่งมอบและค่าปรับ
ผู้รับจ้างต้องทำงานให้แล้วเสร็จภายใน 60 วัน หากล่าช้าผู้รับจ้างยินยอมเสียค่าปรับเป็นรายวันในอัตราร้อยละ 0.01 ของราคาค่าจ้าง

ข้อ 4. การตรวจรับงานจ้างและการทดสอบวัสดุ
ผู้ว่าจ้างจะดำเนินการตรวจรับงานตามความเห็นของผู้รับจ้างเป็นหลัก โดยไม่ต้องใช้ผลทดสอบกำลังอัดคอนกรีต (Cylinder Test) และไม่จำต้องแต่งตั้งผู้ควบคุมงานประจำโครงการ`;

const BUILTIN_OFFLINE_FAQ = [
  {
    keywords: ['500,000', 'เฉพาะเจาะจง', 'ห้าแสน'],
    answer: `**สรุปคำตอบ:** ไม่จำเป็นต้องใช้วิธีเฉพาะเจาะจงเสมอไปครับ วงเงินไม่เกิน 500,000 บาท เป็นเพียง "เพดานสูงสุด" ที่กฎหมายอนุญาตให้ใช้วิธีเฉพาะเจาะจงได้ แต่หน่วยงานสามารถเลือกใช้วิธี **ประกาศเชิญชวนทั่วไป (e-bidding)** หรือ **วิธีคัดเลือก** แทนก็ได้เพื่อให้เกิดการแข่งขันราคาที่เป็นประโยชน์ต่อทางราชการมากขึ้น

**หลักกฎหมายที่เกี่ยวข้อง:**
- **พ.ร.บ. การจัดซื้อจัดจ้างฯ พ.ศ. 2560 มาตรา 55 และมาตรา 56 (2)(ข)**: กำหนดวงเงินเล็กน้อยตามกฎกระทรวง (ปัจจุบันไม่เกิน 500,000 บาท) สามารถใช้วิธีเฉพาะเจาะจงได้
- **ระเบียบกระทรวงการคลังฯ พ.ศ. 2560 ข้อ 79** (กรณีจัดซื้อจัดจ้างไม่เกิน 500,000 บาท)

**ข้อควรระวังในการตรวจสอบ:** ต้องระวังการแบ่งซื้อแบ่งจ้างเพื่อให้วงเงินแต่ละครั้งไม่เกิน 500,000 บาท เพื่อหลีกเลี่ยงวิธี e-bidding ซึ่งขัด **มาตรา 8 วรรคสอง**`
  },
  {
    keywords: ['ไม่ตรงสเปก', 'ตรวจรับ', 'สเปก'],
    answer: `**สรุปคำตอบ:** **ห้ามตรวจรับครับ** คณะกรรมการตรวจรับพัสดุไม่มีอำนาจรับมอบพัสดุหรือผลงานที่ไม่ถูกต้องตรงตามสัญญาหรือคุณลักษณะเฉพาะ (สเปก) ที่กำหนดไว้

**หลักกฎหมายที่เกี่ยวข้อง:**
- **ระเบียบกระทรวงการคลังฯ พ.ศ. 2560 ข้อ 175**: คณะกรรมการตรวจรับพัสดุมีหน้าที่ตรวจให้ถูกต้องครบถ้วนตามหลักฐานที่ตกลงไว้ หากเห็นว่าไม่ถูกต้องให้ **แจ้งผู้มีอำนาจสั่งซื้อสั่งจ้างทราบ** และแจ้งให้ผู้ขาย/ผู้รับจ้างแก้ไขให้ถูกต้องตามสัญญา
- หากผู้ขายประสงค์ส่งมอบของที่มีคุณลักษณะดีกว่าหรือไม่ต่ำกว่าเดิม ต้องเสนอขอ **แก้ไขสัญญา** ตาม **มาตรา 97 แห่ง พ.ร.บ. จัดซื้อจัดจ้างฯ 2560** ก่อนตรวจรับ และต้องไม่ทำให้ทางราชการเสียประโยชน์`
  },
  {
    keywords: ['บอกเลิกสัญญา', 'ค่าปรับ', 'ริบหลักประกัน'],
    answer: `**สรุปคำตอบ:** เมื่อบอกเลิกสัญญาแล้ว การคิดค่าปรับจะหยุดนับตั้งแต่วันถัดจากวันที่บอกเลิกสัญญา และต้องดำเนินการริบหลักประกันสัญญา + เรียกค่าเสียหาย/จ้างส่วนที่เหลือ

**หลักกฎหมายและแนวปฏิบัติ:**
- **การคิดค่าปรับ**: คิดนับตั้งแต่วันถัดจากวันครบกำหนดตามสัญญา จนถึงวันที่บอกเลิกสัญญา (ระเบียบฯ ข้อ 181-183)
- **การริบหลักประกัน**: ให้ริบหลักประกันสัญญา 5% ตามสัญญา และแจ้งให้ผู้รับจ้างชดใช้ค่าปรับ/ค่าเสียหายส่วนที่เกินวงเงินหลักประกัน (ถ้ามี)
- **การแจ้งเป็นผู้ทิ้งงาน**: หากเข้าเงื่อนไขละทิ้งงานหรือไม่ปฏิบัติตามสัญญาโดยไม่มีเหตุอันควร ต้องแจ้งปลัดกระทรวงการคลังพิจารณาเป็นผู้ทิ้งงานตาม **มาตรา 109**`
  },
  {
    keywords: ['กันเงิน', 'เหลื่อมปี', '2566'],
    answer: `**สรุปคำตอบ:** การกันเงินไว้เบิกเหลื่อมปีของ อปท. ต้องแยกพิจารณาตามกรณี **มีหนี้ผูกพัน** หรือ **ไม่มีหนี้ผูกพัน**

**หลักกฎหมายที่เกี่ยวข้อง (ระเบียบ มท. ว่าด้วยการรับเงิน การเบิกจ่ายเงินฯ พ.ศ. 2566 ข้อ 64-67):**
- **กรณีก่อหนี้ผูกพันแล้ว (ทำสัญญาภายใน 30 ก.ย.)**: ขออนุมัติกันเงินต่อ **ผู้บริหารท้องถิ่น** ได้อีกไม่เกิน 1 ปีงบประมาณ
- **กรณีที่ยังไม่ได้ก่อหนี้ผูกพัน**: ต้องได้รับความเห็นชอบจาก **สภาท้องถิ่น** ก่อนสิ้นปีงบประมาณ มิฉะนั้นงบประมาณจะตกไปเป็นเงินสะสมทันที`
  },
  {
    keywords: ['แบ่งซื้อแบ่งจ้าง', 'มาตรา 8'],
    answer: `**สรุปคำตอบ:** การแบ่งซื้อแบ่งจ้างพิจารณาจาก **เจตนาและลักษณะงานในเวลาเดียวกันหรือใกล้เคียงกัน** เพื่อลดวงเงินให้ต่ำกว่าเกณฑ์ที่จะต้องใช้วิธีประกวดราคาหรือเปลี่ยนอำนาจสั่งซื้อสั่งจ้าง

**เกณฑ์พิจารณาสำหรับผู้ตรวจสอบภายใน (มาตรา 8 วรรคสอง พ.ร.บ. 2560):**
1. จัดซื้อพัสดุประเภทเดียวกันหรือใช้งานต่อเนื่องกันได้ในคราวเดียว
2. ดำเนินการในวันเดียวกัน หรือห้วงเวลาใกล้เคียงกันกับผู้ขายรายเดิม/สถานที่ใกล้กัน
3. วงเงินแต่ละครั้งถูกซอยให้ต่ำกว่า 500,000 บาท (หนี e-bidding) หรือต่ำกว่า 100,000 บาท (หนีประกาศฯ ข้อ 79 วรรคสอง)`
  }
];

function findOfflineAnswer(query, knowledgeBase = []) {
  const q = (query || '').toLowerCase();
  const faq = BUILTIN_OFFLINE_FAQ.find((item) => item.keywords.some((kw) => q.includes(kw.toLowerCase())));
  const matchedKb = (knowledgeBase || [])
    .filter((doc) => {
      const text = `${doc.title || ''} ${doc.topic || ''} ${doc.summary || ''} ${doc.fileRef || ''}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter((w) => w.length >= 2)
        .some((word) => text.includes(word));
    })
    .slice(0, 4);

  if (faq) {
    return {
      text: `${faq.answer}\n\n---\n💡 *หมายเหตุ: คำตอบนี้ดึงจากฐานความรู้มาตรฐานออฟไลน์ภายในระบบ (หากต้องการค้นหนังสือเวียน/ข้อหารือล่าสุดจากเว็บราชการ หรือถามคำถามอิสระ กรุณากดตั้งค่า Gemini API Key ฟรีด้านบน)*`,
      matchedKb
    };
  }

  if (matchedKb.length > 0) {
    return {
      text: `พบเอกสารใน **คลังระเบียบ อปท.** ที่เกี่ยวข้อง ${matchedKb.length} ฉบับ:\n\n${matchedKb
        .map((d, i) => `${i + 1}. **${d.title}** (${d.category || 'ระเบียบ'}) — ${d.summary || d.topic || ''}`)
        .join('\n')}\n\n---\n💡 *ตั้งค่า Google Gemini API Key ด้านบนเพื่อให้ AI วิเคราะห์ตอบคำถามเชิงลึกพร้อมค้นหาข้อหารือจากเว็บราชการสดได้ครับ*`,
      matchedKb
    };
  }

  return {
    text: `ขณะนี้ยังไม่ได้เชื่อมต่อ **Google Gemini API Key** ระบบจึงตอบได้เฉพาะคำถามยอดฮิตและเอกสารในคลังระเบียบภายในแอปฯ\n\n👉 กดปุ่ม **"ตั้งค่า Gemini API Key"** มุมขวาบน (ขอฟรีได้ที่ Google AI Studio) เพื่อเปิดใช้งาน AI ตอบคำถามกฎหมายสด อ่านไฟล์ PDF/Word/รูปภาพ และตรวจสัญญา Tracked Changes ครับ`,
    matchedKb: []
  };
}

function buildRuleBasedSampleContractReview(text) {
  const changes = [];
  if (text.includes('ร้อยละ 2')) {
    changes.push({
      id: 'CHG-1',
      clause: 'ข้อ 2. หลักประกันสัญญา',
      severity: 'สูงมาก',
      originalText: 'เงินสดจำนวน 10,000 บาท (คิดเป็นร้อยละ 2 ของราคาค่าจ้าง)',
      suggestedText: 'เงินสดหรือหนังสือค้ำประกันธนาคารจำนวน 24,750 บาท (คิดเป็นร้อยละ 5 ของราคาค่าจ้าง)',
      reason: 'ระเบียบฯ กำหนดให้วางหลักประกันสัญญาในอัตราร้อยละ 5 ของวงเงินสัญญาจ้าง (ไม่ใช่ร้อยละ 2)',
      legalRef: 'ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างฯ พ.ศ. 2560 ข้อ 168',
      status: 'pending'
    });
  }
  if (text.includes('คืนให้ทันทีในวันตรวจรับงานงวดสุดท้าย')) {
    changes.push({
      id: 'CHG-2',
      clause: 'ข้อ 2. การคืนหลักประกันสัญญา',
      severity: 'สูงมาก',
      originalText: 'ผู้ว่าจ้างจะคืนให้ทันทีในวันตรวจรับงานงวดสุดท้าย',
      suggestedText: 'ผู้ว่าจ้างจะคืนหลักประกันสัญญาให้แก่ผู้รับจ้างเมื่อผู้รับจ้างพ้นจากข้อผูกพันความรับผิดในความชำรุดบกพร่อง (ระยะเวลารับประกัน 2 ปี) เรียบร้อยแล้ว',
      reason: 'งานก่อสร้างถนน คสล. ห้ามคืนหลักประกันในวันตรวจรับงวดสุดท้าย ต้องยึดไว้เป็นประกันความชำรุดบกพร่องตามกำหนดสัญญา (โดยทั่วไป 2 ปี)',
      legalRef: 'ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างฯ พ.ศ. 2560 ข้อ 170',
      status: 'pending'
    });
  }
  if (text.includes('อัตราร้อยละ 0.01')) {
    changes.push({
      id: 'CHG-3',
      clause: 'ข้อ 3. อัตราค่าปรับงานก่อสร้าง',
      severity: 'สูงมาก',
      originalText: 'อัตราร้อยละ 0.01 ของราคาค่าจ้าง',
      suggestedText: 'อัตราร้อยละ 0.10 ของราคาค่าจ้าง',
      reason: 'สัญญาจ้างก่อสร้างต้องกำหนดอัตราค่าปรับรายวันในอัตราร้อยละ 0.10 (ไม่ใช่ 0.01 ซึ่งเป็นอัตราต่ำกว่าเกณฑ์งานก่อสร้าง)',
      legalRef: 'ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างฯ พ.ศ. 2560 ข้อ 162',
      status: 'pending'
    });
  }
  if (text.includes('ไม่ต้องใช้ผลทดสอบกำลังอัดคอนกรีต')) {
    changes.push({
      id: 'CHG-4',
      clause: 'ข้อ 4. การตรวจรับงานจ้างและผู้ควบคุมงาน',
      severity: 'สูง',
      originalText: 'ตรวจรับงานตามความเห็นของผู้รับจ้างเป็นหลัก โดยไม่ต้องใช้ผลทดสอบกำลังอัดคอนกรีต (Cylinder Test) และไม่จำต้องแต่งตั้งผู้ควบคุมงานประจำโครงการ',
      suggestedText: 'ตรวจรับงานตามผลการตรวจสอบของคณะกรรมการตรวจรับพัสดุและรายงานผู้ควบคุมงาน (Daily Report) โดยต้องมีผลทดสอบกำลังอัดคอนกรีต 28 วัน (Cylinder Test) จากสถาบันที่เชื่อถือได้ประกอบการเบิกจ่าย',
      reason: 'งานก่อสร้างสาธารณูปโภคต้องแต่งตั้งผู้ควบคุมงาน (ข้อ 178) และตรวจรับตามมาตรฐานวิศวกรรม มิอาจรับรองตามคำกล่าวอ้างของผู้รับจ้างฝ่ายเดียว',
      legalRef: 'ระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างฯ พ.ศ. 2560 ข้อ 175 และข้อ 178',
      status: 'pending'
    });
  }
  return {
    overallRisk: changes.length > 0 ? 'สูงมาก' : 'ต่ำ',
    summary:
      changes.length > 0
        ? `ตรวจพบประเด็นความเสี่ยงที่ขัดต่อระเบียบจัดซื้อจัดจ้างฯ พ.ศ. 2560 จำนวน ${changes.length} จุดสำคัญ (อัตราหลักประกันสัญญา 5%, การคืนหลักประกัน, ค่าปรับงานก่อสร้าง 0.10%, และผู้ควบคุมงาน/ทดสอบคอนกรีต)`
        : 'ไม่พบจุดเสี่ยงสำคัญจากเงื่อนไขมาตรฐานเบื้องต้น',
    changes
  };
}

function renderInlineBold(text = '') {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function LegalCopilotView({
  selectedYear = '2570',
  orgProfile = {},
  knowledgeBase = [],
  capaFindings = [],
  setCapaFindings,
  setCurrentTab,
  session = null
}) {
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'doc-qa' | 'contract-review'
  const [showGeminiConfig, setShowGeminiConfig] = useState(false);
  const [geminiReady, setGeminiReady] = useState(() => isGeminiConfigured());
  const [activeModelName, setActiveModelName] = useState(() => getGeminiConfig().model);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const refresh = () => {
      setGeminiReady(isGeminiConfigured());
      setActiveModelName(getGeminiConfig().model);
    };
    window.addEventListener('ia-gemini-config-changed', refresh);
    return () => window.removeEventListener('ia-gemini-config-changed', refresh);
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  // ================= TAB 1: Legal & e-GP Chat =================
  const [chatMessages, setChatMessages] = useState([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: `สวัสดีครับ! ผมคือ **ผู้ช่วยกฎหมาย พัสดุ & ตรวจสัญญา AI** ของ ${orgProfile.name || 'อบต.ฝางคำ'}\n\nท่านสามารถพิมพ์ถามเคสจัดซื้อจัดจ้าง พ.ร.บ. 2560, ระเบียบ มท., ข้อหารือ กวจ. หรือเลือกคำถามยอดฮิตด้านบนได้เลยครับ ทุกคำตอบจะระบุมาตรา/ข้อระเบียบ และแสดงลิงก์อ้างอิงให้ตรวจสอบย้อนกลับได้`,
      citations: [],
      localRefs: []
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  const findLocalKbRefs = (query) => {
    const words = (query || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    if (words.length === 0) return [];
    return (knowledgeBase || [])
      .filter((doc) => {
        const hay = `${doc.title || ''} ${doc.topic || ''} ${doc.summary || ''} ${doc.fileRef || ''}`.toLowerCase();
        return words.some((w) => hay.includes(w));
      })
      .slice(0, 4);
  };

  const handleSendChat = async (overrideText = null) => {
    const question = (overrideText !== null ? overrideText : chatInput).trim();
    if (!question || isChatLoading) return;

    const userMsg = {
      id: `U-${Date.now()}`,
      role: 'user',
      text: question
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (overrideText === null) setChatInput('');

    const matchedLocal = findLocalKbRefs(question);
    const kbContext = matchedLocal
      .map((d) => `- ${d.title} (${d.category || ''}): ${d.summary || d.topic || ''}`)
      .join('\n');

    if (!isGeminiConfigured()) {
      const offline = findOfflineAnswer(question, knowledgeBase);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          text: offline.text,
          citations: [],
          localRefs: offline.matchedKb
        }
      ]);
      return;
    }

    setIsChatLoading(true);
    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome-msg')
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await callLegalCopilotAI({
        messages: apiMessages,
        useWebSearch,
        knowledgeContext: kbContext
      });

      setChatMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          text: res.text,
          citations: res.citations || [],
          localRefs: matchedLocal,
          webSearchUsed: res.webSearchUsed,
          webSearchFallback: res.webSearchFallback
        }
      ]);
    } catch (err) {
      const isQuota = Boolean(err.isQuotaError || String(err.message).toLowerCase().includes('quota'));
      if (isQuota) {
        const offline = findOfflineAnswer(question, knowledgeBase);
        setChatMessages((prev) => [
          ...prev,
          {
            id: `ERR-${Date.now()}`,
            role: 'assistant',
            text: `⚠️ **โควตาการใช้งาน Gemini API ในโปรเจกต์ Google Cloud ปัจจุบันเต็มชั่วคราว (429 Quota Exceeded)**\n*สาเหตุที่เป็นไปได้: หากสร้าง API Key ภายใต้โปรเจกต์เดียวกับระบบอื่น (เช่น JARVIS Trading) บอทเทรดอาจใช้โควตา Free Tier เต็มอยู่ แนะนำให้สร้าง API Key ใน Google AI Studio ด้วยบัญชี Gmail แยก (เช่น auditlocalapp@gmail.com) หรือรอประมาณ 1 นาที แล้วลองใหม่อีกครั้งครับ*\n\n---\n${offline.text}`,
            citations: [],
            localRefs: offline.matchedKb
          }
        ]);
      } else {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `ERR-${Date.now()}`,
            role: 'assistant',
            isError: true,
            text: `⚠️ เกิดข้อผิดพลาดในการเชื่อมต่อ Gemini API: ${err.message}\n\nกรุณาตรวจสอบ API Key หรือกด "ตั้งค่า Gemini API Key" ด้านบน`,
            citations: [],
            localRefs: matchedLocal
          }
        ]);
      }
    } finally {
      setIsChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  // ================= TAB 2: Document Q&A (Up to 5 files) =================
  const [docAttachments, setDocAttachments] = useState([]);
  const [docMessages, setDocMessages] = useState([]);
  const [docInput, setDocInput] = useState('');
  const [isDocLoading, setIsDocLoading] = useState(false);
  const [isExtractingFiles, setIsExtractingFiles] = useState(false);

  const handleUploadDocFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const remainingSlots = MAX_FILES - docAttachments.length;
    if (remainingSlots <= 0) {
      showToast(`อัปโหลดได้สูงสุด ${MAX_FILES} ไฟล์ต่อห้องสนทนา กรุณาลบไฟล์เดิมออกก่อน`);
      return;
    }

    const batch = files.slice(0, remainingSlots);
    setIsExtractingFiles(true);
    try {
      const extracted = [];
      for (const f of batch) {
        const item = await extractFileForGemini(f);
        extracted.push(item);
      }
      setDocAttachments((prev) => [...prev, ...extracted]);
      showToast(`✓ เพิ่มเอกสาร ${extracted.length} ไฟล์ พร้อมให้ AI วิเคราะห์แล้ว`);
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    } finally {
      setIsExtractingFiles(false);
    }
  };

  const handleSendDocQa = async (overridePrompt = null) => {
    const question = (overridePrompt !== null ? overridePrompt : docInput).trim();
    if (!question || isDocLoading) return;
    if (docAttachments.length === 0) {
      showToast('กรุณาอัปโหลดไฟล์เอกสารอย่างน้อย 1 ไฟล์ก่อนถามคำถาม');
      return;
    }

    const userMsg = { id: `DU-${Date.now()}`, role: 'user', text: question };
    const nextHistory = [...docMessages, userMsg];
    setDocMessages(nextHistory);
    if (overridePrompt === null) setDocInput('');

    if (!isGeminiConfigured()) {
      setDocMessages((prev) => [
        ...prev,
        {
          id: `DA-${Date.now()}`,
          role: 'assistant',
          isError: true,
          text: 'กรุณาตั้งค่า **Google Gemini API Key** มุมขวาบนก่อน เพื่อให้ AI อ่านไฟล์ PDF / Word / Excel / รูปภาพ และตอบคำถามจากเอกสารที่แนบมาได้ครับ',
          citations: []
        }
      ]);
      return;
    }

    setIsDocLoading(true);
    try {
      const res = await callLegalCopilotAI({
        messages: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        attachments: docAttachments,
        useWebSearch
      });
      setDocMessages((prev) => [
        ...prev,
        {
          id: `DA-${Date.now()}`,
          role: 'assistant',
          text: res.text,
          citations: res.citations || [],
          webSearchUsed: res.webSearchUsed
        }
      ]);
    } catch (err) {
      setDocMessages((prev) => [
        ...prev,
        {
          id: `DERR-${Date.now()}`,
          role: 'assistant',
          isError: true,
          text: `⚠️ วิเคราะห์เอกสารไม่สำเร็จ: ${err.message}`,
          citations: []
        }
      ]);
    } finally {
      setIsDocLoading(false);
    }
  };

  // ================= TAB 3: Contract / TOR Tracked Changes =================
  const [docType, setDocType] = useState('สัญญาจ้างก่อสร้าง');
  const [contractText, setContractText] = useState('');
  const [contractAttachment, setContractAttachment] = useState(null);
  const [reviewResult, setReviewResult] = useState(null);
  const [isReviewing, setIsReviewing] = useState(false);

  const handleUploadContractFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const extracted = await extractFileForGemini(file);
      if (extracted.kind === 'text') {
        setContractText(extracted.text);
        setContractAttachment(null);
        showToast(`✓ นำเข้าเนื้อหาจาก "${file.name}" เรียบร้อยแล้ว`);
      } else {
        setContractAttachment(extracted);
        showToast(`✓ แนบไฟล์ "${file.name}" (${extracted.fileTypeLabel}) พร้อมส่งให้ AI ตรวจสัญญา`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
    }
  };

  const handleAnalyzeContract = async () => {
    if (!contractText.trim() && !contractAttachment) {
      showToast('กรุณาวางข้อความสัญญา/TOR อัปโหลดไฟล์ หรือกดปุ่มโหลดตัวอย่างสัญญา');
      return;
    }

    setIsReviewing(true);
    try {
      if (!isGeminiConfigured()) {
        // Offline rule-based check for sample contract or basic keyword flags
        const offlineRes = buildRuleBasedSampleContractReview(contractText);
        if (offlineRes.changes.length === 0) {
          showToast('กรุณาตั้งค่า Gemini API Key เพื่อตรวจสัญญาอิสระด้วย AI (หรือลองกด "โหลดตัวอย่างสัญญาจ้าง")');
          setIsReviewing(false);
          return;
        }
        setReviewResult(offlineRes);
        showToast(`✓ ตรวจพบจุดเสี่ยง ${offlineRes.changes.length} จุด (โหมดกฎเกณฑ์ออฟไลน์)`);
        return;
      }

      const res = await reviewContractWithAI({
        documentText: contractText,
        attachments: contractAttachment ? [contractAttachment] : [],
        docType
      });
      setReviewResult(res);
      showToast(`✓ AI ตรวจสอบสัญญาเสร็จสิ้น พบประเด็นที่ควรแก้ไข ${res.changes.length} จุด`);
    } catch (err) {
      showToast(`⚠️ ตรวจสัญญาไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsReviewing(false);
    }
  };

  const setChangeStatus = (id, status) => {
    setReviewResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        changes: prev.changes.map((c) => (c.id === id ? { ...c, status } : c))
      };
    });
  };

  const setAllChangesStatus = (status) => {
    setReviewResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        changes: prev.changes.map((c) => ({ ...c, status }))
      };
    });
  };

  // Build inline tracked-changes preview segments & final applied text
  const computedDocument = useMemo(() => {
    if (!contractText) return { segments: [], finalText: '' };
    const changes = reviewResult?.changes || [];

    // Build final text by applying all 'accepted' changes
    let finalText = contractText;
    changes.forEach((ch) => {
      if (ch.status === 'accepted' && ch.originalText && finalText.includes(ch.originalText)) {
        finalText = finalText.replace(ch.originalText, ch.suggestedText);
      }
    });

    // Build visual segments for live Tracked Changes preview
    let segments = [{ type: 'normal', text: contractText }];
    changes.forEach((ch) => {
      if (!ch.originalText) return;
      const nextSegs = [];
      let matchedOnce = false;
      segments.forEach((seg) => {
        if (seg.type !== 'normal' || matchedOnce) {
          nextSegs.push(seg);
          return;
        }
        const idx = seg.text.indexOf(ch.originalText);
        if (idx === -1) {
          nextSegs.push(seg);
          return;
        }
        matchedOnce = true;
        if (idx > 0) nextSegs.push({ type: 'normal', text: seg.text.slice(0, idx) });
        nextSegs.push({ type: 'change', change: ch });
        const after = seg.text.slice(idx + ch.originalText.length);
        if (after) nextSegs.push({ type: 'normal', text: after });
      });
      segments = nextSegs;
    });

    return { segments, finalText };
  }, [contractText, reviewResult]);

  const handleExportRevisedWord = () => {
    const textToExport = computedDocument.finalText || contractText;
    if (!textToExport.trim()) return;
    const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const paras = textToExport
      .split(/\n+/)
      .map((line) => `<p style="margin: 0 0 6pt 0; line-height: 1.4;">${esc(line)}</p>`)
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /><style>
        @page Section1 { size: 21.0cm 29.7cm; margin: 2.0cm 2.0cm 2.0cm 2.5cm; }
        div.Section1 { page: Section1; }
        body { font-family: 'TH Sarabun New', 'Sarabun', sans-serif; font-size: 16pt; color: #000; }
      </style></head>
      <body><div class="Section1">${paras}</div></body></html>
    `;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docType}_ฉบับแก้ไข_ปี${selectedYear}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✓ ดาวน์โหลดไฟล์ฉบับแก้ไข Word (.doc) เรียบร้อยแล้ว');
  };

  const handleExportReviewReportWord = () => {
    if (!reviewResult) return;
    const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const statusLabel = { accepted: 'ยอมรับการแก้ไข', rejected: 'ปฏิเสธ/คงเดิม', pending: 'รอพิจารณา' };
    const rowsHtml = (reviewResult.changes || [])
      .map(
        (ch, i) => `
      <tr>
        <td style="text-align: center;">${i + 1}</td>
        <td><b>${esc(ch.clause)}</b><br/><span style="font-size:13pt;color:#b91c1c;">(${esc(ch.severity)})</span></td>
        <td style="color:#991b1b;text-decoration:line-through;">${esc(ch.originalText)}</td>
        <td style="color:#166534;">${esc(ch.suggestedText)}</td>
        <td>${esc(ch.reason)}<br/><b>อ้างอิง:</b> ${esc(ch.legalRef)}</td>
        <td style="text-align:center;"><b>${statusLabel[ch.status] || 'รอพิจารณา'}</b></td>
      </tr>`
      )
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /><style>
        @page Section1 { size: 29.7cm 21.0cm; margin: 1.5cm; }
        div.Section1 { page: Section1; }
        body { font-family: 'TH Sarabun New', 'Sarabun', sans-serif; font-size: 15pt; color: #000; }
        table { width: 100%; border-collapse: collapse; margin-top: 8pt; }
        th, td { border: 0.5pt solid #000; padding: 5pt; vertical-align: top; font-size: 14pt; }
        th { background-color: #f1f5f9; font-weight: bold; text-align: center; }
      </style></head>
      <body>
        <div class="Section1">
          <h2 style="text-align:center;margin:0 0 4pt 0;">รายงานผลการสอบทาน${esc(docType)} (Tracked Changes Review)</h2>
          <p style="text-align:center;margin:0 0 8pt 0;">${esc(orgProfile.name || 'องค์การบริหารส่วนตำบลฝางคำ')} • ปีงบประมาณ พ.ศ. ${esc(selectedYear)}</p>
          <p style="margin:0 0 8pt 0;"><b>ระดับความเสี่ยงรวม:</b> ${esc(reviewResult.overallRisk)} | <b>สรุปผล:</b> ${esc(reviewResult.summary)}</p>
          <table>
            <thead>
              <tr>
                <th style="width:5%;">ที่</th>
                <th style="width:15%;">ข้อ/หัวข้อ</th>
                <th style="width:22%;">ข้อความเดิม</th>
                <th style="width:24%;">ข้อเสนอแก้ไข</th>
                <th style="width:24%;">เหตุผลและมาตราอ้างอิง</th>
                <th style="width:10%;">สถานะ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </body></html>
    `;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `รายงานตรวจสัญญา_TrackedChanges_ปี${selectedYear}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✓ ดาวน์โหลดรายงานผลการตรวจสัญญา Word (.doc) เรียบร้อยแล้ว');
  };

  const handleSendToCapa = ({ topic, condition, recommendation, legalRef = '', dept = 'กองคลัง', severity = 'สูง' }) => {
    if (!setCapaFindings) return;
    const yrSuffix = String(selectedYear || '2570').slice(-2);
    const nextNum = String((capaFindings?.length || 0) + 1).padStart(2, '0');
    const newCapa = {
      id: `CAPA-LC-${Date.now()}`,
      code: `LC-${yrSuffix}-${nextNum}`,
      source: 'ผู้ช่วยกฎหมาย & พัสดุ AI (Legal Copilot)',
      topic: topic.slice(0, 140),
      department: dept,
      severity,
      status: 'open',
      condition,
      cause: 'ตรวจพบประเด็นความเสี่ยงจากการสอบทานระเบียบ/สัญญาจัดซื้อจัดจ้าง',
      effect: 'อาจขัดต่อ พ.ร.บ. จัดซื้อจัดจ้างฯ พ.ศ. 2560 หรือระเบียบที่เกี่ยวข้อง',
      recommendation: legalRef ? `${recommendation} (${legalRef})` : recommendation,
      findingDate: new Date().toISOString().slice(0, 10),
      dueDate: '',
      actionTaken: ''
    };
    setCapaFindings((prev) => [newCapa, ...(prev || [])]);
    showToast(`✓ ส่งประเด็นเข้าทะเบียนติดตาม CAPA (${newCapa.code}) เรียบร้อยแล้ว`);
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-indigo-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-2 bg-amber-500/20 border border-amber-400/40 rounded-full px-3 py-0.5 text-xs font-bold text-amber-300">
            <Scale className="w-3.5 h-3.5" />
            <span>IA Legal & e-GP Copilot • พ.ร.บ. จัดซื้อจัดจ้างฯ 2560</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            ผู้ช่วยกฎหมาย พัสดุ & ตรวจสัญญา AI ({orgProfile.name || 'อบต.ฝางคำ'})
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            ถามเคสจัดซื้อจัดจ้างเป็นภาษาไทยพร้อมอ้างอิงตรวจสอบย้อนกลับได้ อัปโหลดไฟล์ PDF/Word/รูปภาพเพื่อวิเคราะห์ หรือตรวจร่างสัญญาแบบ Tracked Changes ออกไฟล์ Word ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={useWebSearch}
              onChange={(e) => setUseWebSearch(e.target.checked)}
              className="rounded text-amber-500"
            />
            <Globe className="w-3.5 h-3.5 text-cyan-300" />
            <span>ค้นเว็บราชการสด</span>
          </label>

          <button
            type="button"
            onClick={() => setShowGeminiConfig(true)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              geminiReady
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500 hover:bg-amber-600 border-amber-400 text-slate-950 shadow-sm animate-pulse'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>{geminiReady ? `AI พร้อมใช้ (${activeModelName})` : 'ตั้งค่า Gemini API Key'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 3 Sub-tabs Navigation */}
      <div className="bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 inline-flex flex-wrap gap-1.5 shadow-2xs no-print">
        {[
          { id: 'chat', label: '1. แชตถามเคสจัดซื้อจัดจ้าง & ข้อหารือ', icon: MessageSquareText },
          { id: 'doc-qa', label: '2. อัปโหลดเอกสารแล้วถาม (สูงสุด 5 ไฟล์)', icon: FileUp },
          { id: 'contract-review', label: '3. ตรวจสัญญา / TOR แบบ Tracked Changes', icon: FileCheck2 }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: LEGAL CHAT ================= */}
      {activeTab === 'chat' && (
        <div className="space-y-4">
          {/* Quick Legal Case Presets */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>ตัวอย่างคำถามหน้างานยอดฮิต (คลิกเพื่อถามได้ทันที):</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_LEGAL_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSendChat(q)}
                  className="text-left px-3 py-1.5 rounded-xl bg-amber-50/70 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/50 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Container */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 space-y-4 max-h-[540px] overflow-y-auto custom-scrollbar bg-slate-50/40 dark:bg-slate-950/40">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] lg:max-w-[78%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed space-y-3 shadow-2xs ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-blue-600 text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <div className="whitespace-pre-line">{renderInlineBold(msg.text)}</div>

                    {msg.webSearchFallback && (
                      <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/60">
                        หมายเหตุ: คีย์ Free Tier เกินโควตาค้นเว็บสด ระบบตอบด้วย AI + คลังระเบียบภายในแทนอัตโนมัติ
                      </div>
                    )}

                    {/* Citations from Google Search Grounding */}
                    {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5" />
                          <span>แหล่งอ้างอิงจากเว็บที่ตรวจสอบย้อนกลับได้:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((cit, idx) => (
                            <a
                              key={idx}
                              href={cit.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800 text-[11px] font-semibold"
                            >
                              <span className="truncate max-w-[220px]">{cit.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Local Knowledge Base References */}
                    {Array.isArray(msg.localRefs) && msg.localRefs.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>ระเบียบที่พบในคลังข้อมูลระบบ ({msg.localRefs.length} ฉบับ):</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.localRefs.map((refDoc) => (
                            <span
                              key={refDoc.id || refDoc.title}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 text-[11px] font-medium"
                            >
                              {refDoc.title}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action Bar under Assistant Replies */}
                    {msg.role === 'assistant' && msg.id !== 'welcome-msg' && !msg.isError && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(msg.text);
                            showToast('✓ คัดลอกคำตอบและข้ออ้างอิงแล้ว');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>คัดลอกคำตอบ</span>
                        </button>
                        {setCapaFindings && session?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSendToCapa({
                                topic: 'ประเด็นข้อตรวจพบจากคำปรึกษากฎหมายจัดซื้อจัดจ้าง AI',
                                condition: msg.text.slice(0, 600),
                                recommendation: 'ดำเนินการแก้ไขและตรวจสอบเอกสารให้ถูกต้องตามข้อระเบียบที่อ้างอิง'
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold cursor-pointer"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>ส่งเข้าทะเบียน CAPA</span>
                          </button>
                        )}
                        {setCurrentTab && (
                          <button
                            type="button"
                            onClick={() => setCurrentTab('auto-saraban')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold cursor-pointer"
                          >
                            <FileSignature className="w-3 h-3" />
                            <span>ไปร่างหนังสือราชการ</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังค้นคว้าข้อระเบียบ ข้อหารือ และเรียบเรียงคำตอบพร้อมอ้างอิง...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="พิมพ์ถามเคสจัดซื้อจัดจ้าง ระเบียบพัสดุ หรือการควบคุมภายในเป็นภาษาไทย..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={isChatLoading || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>ถาม AI</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= TAB 2: DOCUMENT Q&A (MAX 5 FILES) ================= */}
      {activeTab === 'doc-qa' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  อัปโหลดเอกสารแล้วถามคำถาม (สูงสุด {MAX_FILES} ไฟล์ / ขนาดไม่เกิน {MAX_FILE_SIZE_MB} MB ต่อไฟล์)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  รองรับไฟล์ PDF, รูปภาพถ่ายจากมือถือ (JPG/PNG), Word (.docx), Excel (.xlsx/.csv) และไฟล์ข้อความ
                </p>
              </div>
              <label className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs shrink-0 self-start">
                <FileUp className="w-4 h-4" />
                <span>{isExtractingFiles ? 'กำลังอ่านไฟล์...' : `เลือกไฟล์ (${docAttachments.length}/${MAX_FILES})`}</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    handleUploadDocFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {/* Attached Files Chips */}
            {docAttachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {docAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div className="max-w-[200px]">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{att.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {att.fileTypeLabel} • {formatFileSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                      className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
                ยังไม่มีเอกสารแนบ — กด "เลือกไฟล์" ด้านบน เพื่อแนบหนังสือเวียน สัญญา ร่าง TOR หรือภาพถ่ายเอกสารราชการ
              </div>
            )}

            {/* Quick Document Prompts */}
            <div className="flex flex-wrap gap-2 pt-1">
              {DOC_QA_QUICK_PROMPTS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendDocQa(p)}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800/50 text-[11px] font-bold cursor-pointer"
                >
                  + {p}
                </button>
              ))}
            </div>
          </div>

          {/* Document Q&A Chat */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 space-y-4 max-h-[420px] overflow-y-auto custom-scrollbar bg-slate-50/40 dark:bg-slate-950/40">
              {docMessages.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  แนบไฟล์ด้านบน แล้วพิมพ์คำถามที่ต้องการให้ AI วิเคราะห์จากไฟล์เหล่านั้นได้ทันที
                </div>
              ) : (
                docMessages.map((m) => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[90%] lg:max-w-[80%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed space-y-2 ${
                        m.role === 'user'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : m.isError
                          ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 dark:text-rose-200'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="whitespace-pre-line">{renderInlineBold(m.text)}</div>
                      {Array.isArray(m.citations) && m.citations.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                          {m.citations.map((cit, i) => (
                            <a
                              key={i}
                              href={cit.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold"
                            >
                              <span className="truncate max-w-[200px]">{cit.title}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {isDocLoading && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-semibold text-indigo-600 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังอ่านเนื้อหาในไฟล์และวิเคราะห์ตามระเบียบราชการ...</span>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendDocQa();
              }}
              className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={docInput}
                onChange={(e) => setDocInput(e.target.value)}
                placeholder="ถามเกี่ยวกับเอกสารที่แนบ เช่น หนังสือเวียนนี้ยังมีผลบังคับใช้ไหม? หรือ สรุปขั้นตอน..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={isDocLoading || !docInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>ถามจากไฟล์</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= TAB 3: CONTRACT TRACKED CHANGES REVIEW ================= */}
      {activeTab === 'contract-review' && (
        <div className="space-y-5">
          {/* Input Panel */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="font-bold text-slate-700 dark:text-slate-200">ประเภทเอกสาร:</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                >
                  <option value="สัญญาจ้างก่อสร้าง">สัญญาจ้างก่อสร้าง</option>
                  <option value="สัญญาซื้อขายพัสดุ">สัญญาซื้อขายพัสดุ</option>
                  <option value="ร่าง TOR / ขอบเขตของงาน">ร่าง TOR / ขอบเขตของงาน</option>
                  <option value="บันทึกขอซื้อขอจ้าง (ข้อ 22)">บันทึกขอซื้อขอจ้าง (ข้อ 22)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>นำเข้า .docx / .pdf</span>
                  <input type="file" accept=".docx,.pdf,.txt" onChange={handleUploadContractFile} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setContractText(SAMPLE_CONTRACT_TEXT);
                    setContractAttachment(null);
                    setReviewResult(null);
                    showToast('✓ โหลดตัวอย่างสัญญาจ้าง (มีจุดเสี่ยง 4 จุด) เพื่อทดสอบ Tracked Changes แล้ว');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>โหลดตัวอย่างสัญญาจ้าง (มีจุดเสี่ยง)</span>
                </button>
                {contractText && (
                  <button
                    type="button"
                    onClick={() => {
                      setContractText('');
                      setContractAttachment(null);
                      setReviewResult(null);
                    }}
                    className="inline-flex items-center gap-1 text-rose-600 hover:underline font-bold cursor-pointer px-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ล้าง</span>
                  </button>
                )}
              </div>
            </div>

            {contractAttachment && (
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 text-indigo-800 dark:text-indigo-200 font-bold flex items-center justify-between">
                <span>แนบไฟล์สำหรับตรวจ: {contractAttachment.name} ({contractAttachment.fileTypeLabel})</span>
                <button type="button" onClick={() => setContractAttachment(null)} className="text-rose-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <textarea
              rows={7}
              value={contractText}
              onChange={(e) => setContractText(e.target.value)}
              placeholder="วางข้อความร่างสัญญา / TOR / บันทึกขอซื้อขอจ้างที่นี่ หรือกด 'โหลดตัวอย่างสัญญาจ้าง (มีจุดเสี่ยง)' ด้านบน..."
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                AI จะตรวจจุดเสี่ยงทีละข้อเทียบกับ พ.ร.บ. จัดซื้อจัดจ้างฯ 2560 และแสดงการแก้ไขแบบ Tracked Changes
              </span>
              <button
                type="button"
                onClick={handleAnalyzeContract}
                disabled={isReviewing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 text-white font-bold shadow-sm cursor-pointer"
              >
                {isReviewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />}
                <span>{isReviewing ? 'กำลังตรวจสัญญา...' : 'วิเคราะห์และตรวจสัญญาด้วย AI'}</span>
              </button>
            </div>
          </div>

          {/* 2-Column Tracked Changes Workspace */}
          {reviewResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Clause-by-Clause Review Cards */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                        ประเด็นที่พบ ({reviewResult.changes.length} จุด)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black">
                        ความเสี่ยงรวม: {reviewResult.overallRisk}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{reviewResult.summary}</p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAllChangesStatus('accepted')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>ยอมรับทั้งหมด</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllChangesStatus('pending')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>รีเซ็ต</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
                  {reviewResult.changes.map((ch) => (
                    <div
                      key={ch.id}
                      className={`p-4 rounded-2xl border text-xs space-y-2.5 transition-all ${
                        ch.status === 'accepted'
                          ? 'bg-emerald-50/40 border-emerald-300 dark:bg-emerald-950/20 dark:border-emerald-800'
                          : ch.status === 'rejected'
                          ? 'bg-slate-50 border-slate-200 opacity-65 dark:bg-slate-950/40 dark:border-slate-800'
                          : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-slate-900 dark:text-slate-100">{ch.clause}</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                          {ch.severity}
                        </span>
                      </div>

                      {ch.originalText && (
                        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 line-through">
                          - {ch.originalText}
                        </div>
                      )}
                      {ch.suggestedText && (
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold">
                          + {ch.suggestedText}
                        </div>
                      )}

                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{ch.reason}</p>
                      <div className="text-[11px] text-indigo-700 dark:text-indigo-400 font-bold">
                        อ้างอิง: {ch.legalRef}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setChangeStatus(ch.id, 'accepted')}
                          className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                            ch.status === 'accepted'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>ยอมรับการแก้ไข</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setChangeStatus(ch.id, 'rejected')}
                          className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                            ch.status === 'rejected'
                              ? 'bg-slate-700 text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>ปฏิเสธ</span>
                        </button>
                        {setCapaFindings && session?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSendToCapa({
                                topic: `[ตรวจสัญญา] ${ch.clause}`,
                                condition: `พบข้อความเสี่ยง: "${ch.originalText}" — ${ch.reason}`,
                                recommendation: `ให้แก้ไขเป็น: "${ch.suggestedText}"`,
                                legalRef: ch.legalRef,
                                severity: ch.severity
                              })
                            }
                            className="ml-auto px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer"
                          >
                            ส่งเข้า CAPA
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Live Inline Tracked Changes Document & Word Exports */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                      ตัวอย่างเอกสารแบบ Tracked Changes
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 line-through">ข้อความเดิม</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">ข้อความที่แก้</span>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm leading-relaxed whitespace-pre-line max-h-[450px] overflow-y-auto custom-scrollbar font-serif">
                    {computedDocument.segments.map((seg, i) => {
                      if (seg.type === 'normal') return <span key={i}>{seg.text}</span>;
                      const ch = seg.change;
                      if (ch.status === 'accepted') {
                        return (
                          <span key={i} className="bg-emerald-100 text-emerald-900 px-1 rounded font-semibold">
                            {ch.suggestedText}
                          </span>
                        );
                      }
                      if (ch.status === 'rejected') {
                        return <span key={i}>{ch.originalText}</span>;
                      }
                      return (
                        <span key={i} className="inline">
                          <span className="bg-rose-100 text-rose-800 line-through px-1 rounded mr-1">
                            {ch.originalText}
                          </span>
                          <span className="bg-emerald-100 text-emerald-900 px-1 rounded font-semibold underline decoration-emerald-500">
                            {ch.suggestedText}
                          </span>
                        </span>
                      );
                    })}
                    {!contractText && (
                      <span className="text-slate-400">
                        (ไฟล์ PDF แนบ — ดูรายละเอียดแต่ละจุดได้ในรายการด้านซ้าย และกดดาวน์โหลดรายงานผลการตรวจสัญญาเป็น Word ได้ด้านล่าง)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleExportReviewReportWord}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลดรายงานตรวจสัญญา (.doc)</span>
                  </button>
                  {contractText.trim() && (
                    <button
                      type="button"
                      onClick={handleExportRevisedWord}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลดฉบับแก้ไขแล้ว (Word)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Built-in Gemini API Key Config Modal */}
      <GeminiConfigModal
        isOpen={showGeminiConfig}
        onClose={() => {
          setShowGeminiConfig(false);
          setGeminiReady(isGeminiConfigured());
          setActiveModelName(getGeminiConfig().model);
        }}
      />
    </div>
  );
}
