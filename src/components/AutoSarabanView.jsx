import React, { useState, useMemo } from 'react';
import {
  FileText,
  Download,
  Printer,
  Sparkles,
  CheckCircle2,
  Copy,
  RefreshCw,
  Loader2
} from 'lucide-react';
import { callGeminiApi, isGeminiConfigured } from '../services/geminiAiService';
import SarabanMemoHeader from './SarabanMemoHeader';
import {
  exportSarabanMemoDocx,
  formatSarabanText,
  getSarabanOrgMeta
} from '../utils/sarabanDocx';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

function getTodayThaiDate() {
  const d = new Date();
  return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
}

export default function AutoSarabanView({
  selectedYear = '2570',
  orgProfile = {},
  annualPlans = [],
  capaFindings = [],
  riskManagement = {},
  pbcRequests = []
}) {
  const meta = getSarabanOrgMeta(orgProfile);
  const [useThaiDigits, setUseThaiDigits] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const templates = useMemo(() => {
    const planLines =
      annualPlans.length > 0
        ? annualPlans
            .map(
              (p, i) =>
                `   ${i + 1}. ${p.topic || p.title || p.activity} (${p.department || 'ทุกกอง'} - ${p.quarter || p.period || 'ตามกำหนด'})`
            )
            .join('\n')
        : '   1. การรับเงินและนำส่งเงิน (กองคลัง)\n   2. การเก็บรักษาเงินและการนำเงินฝากบัญชีธนาคาร (กองคลัง)\n   3. การเบิกจ่ายเงินผ่านระบบ KTB Corporate Online (กองคลัง)';

    const openCapas = capaFindings.filter((c) => c.status !== 'verified_closed' && c.status !== 'closed');
    const capaLines =
      openCapas.length > 0
        ? openCapas
            .map((c, i) => `   ${i + 1}. [${c.code || `CAPA-${i + 1}`}] ${c.topic || c.title} (${c.department}) — ข้อเสนอแนะ: ${c.recommendation || '-'}`)
            .join('\n')
        : '   1. (ระบุข้อตรวจพบและข้อเสนอแนะที่อยู่ระหว่างการติดตาม)';

    const bs1Count = Array.isArray(riskManagement?.bs1) ? riskManagement.bs1.length : 0;
    const pbcPending = pbcRequests.filter((r) => r.status !== 'approved');
    const pbcLines =
      pbcPending.length > 0
        ? pbcPending.slice(0, 10).map((r, i) => `   ${i + 1}. ${r.documentName} (${r.department})`).join('\n')
        : '   1. ทะเบียนคุมใบเสร็จรับเงิน เล่มใบเสร็จรับเงิน และใบนำส่งเงิน/Pay-in Slip\n   2. คำสั่งแต่งตั้งคณะกรรมการเก็บรักษาเงิน แฟ้มรายงานเงินคงเหลือประจำวัน และงบกระทบยอดธนาคาร\n   3. คำสั่งกำหนดสิทธิ์ระบบ KTB Corporate Online ฎีกาเบิกจ่าย และ Statement ธนาคาร';

    const defaultDocNo = `${meta.docCode}/............`;

    return {
      approve_plan: {
        label: '1. ขออนุมัติแผนการตรวจสอบภายในประจำปี',
        docNo: defaultDocNo,
        subject: `ขออนุมัติแผนการตรวจสอบภายในประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: `${meta.approverPosition} (ผ่าน ${meta.palatPosition})`,
        enclosures: [`แผนการตรวจสอบประจำปี ประจำปีงบประมาณ พ.ศ. ${selectedYear}   จำนวน 1 ชุด`],
        includeApprovalBlock: true,
        body: `ตามพระราชบัญญัติวินัยการเงินการคลังของรัฐ พ.ศ. 2561 มาตรา 79 ประกอบหลักเกณฑ์กระทรวงการคลังว่าด้วยมาตรฐานและหลักเกณฑ์ปฏิบัติการตรวจสอบภายในสำหรับหน่วยงานของรัฐ พ.ศ. 2561 และที่แก้ไขเพิ่มเติมถึง (ฉบับที่ 4) พ.ศ. 2566 กำหนดให้หน่วยตรวจสอบภายในจัดทำแผนการตรวจสอบประจำปีโดยพิจารณาจากผลการประเมินความเสี่ยง และเสนอต่อผู้บริหารท้องถิ่นพิจารณาอนุมัติ นั้น

ในการนี้ หน่วยตรวจสอบภายใน ${meta.orgName} ได้ดำเนินการประเมินความเสี่ยงตามเกณฑ์มาตรฐานครบทุกส่วนราชการ และจัดทำแผนการตรวจสอบภายในประจำปีงบประมาณ พ.ศ. ${selectedYear} เรียบร้อยแล้ว โดยมีโครงการตรวจสอบเป้าหมาย จำนวน ${annualPlans.length || 10} กิจกรรม ดังนี้
${planLines}

จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติแผนการตรวจสอบภายในประจำปีงบประมาณ พ.ศ. ${selectedYear} เพื่อใช้เป็นกรอบแนวทางในการปฏิบัติงานตรวจสอบภายในต่อไป`
      },
      circular_plan: {
        label: '2. แจ้งเวียนแผนการตรวจสอบประจำปี (ถึงทุกสำนัก/กอง)',
        docNo: defaultDocNo,
        subject: `แจ้งเวียนแผนการตรวจสอบภายใน ประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: 'หัวหน้าสำนักปลัด ผู้อำนวยการกองคลัง ผู้อำนวยการกองช่าง และผู้อำนวยการกองการศึกษา ศาสนา และวัฒนธรรม',
        enclosures: [
          `1. แผนการตรวจสอบประจำปี ประจำปีงบประมาณ พ.ศ. ${selectedYear}   จำนวน 1 ชุด`,
          `2. รายละเอียดประกอบขอบเขตการตรวจสอบ ประจำปีงบประมาณ พ.ศ. ${selectedYear}   จำนวน 1 ชุด`
        ],
        includeApprovalBlock: false,
        body: `ตามพระราชบัญญัติวินัยการเงินการคลังของรัฐ พ.ศ. 2561 ประกอบกับหลักเกณฑ์กระทรวงการคลังว่าด้วยมาตรฐานและหลักเกณฑ์ปฏิบัติการตรวจสอบภายในสำหรับหน่วยงานของรัฐ พ.ศ. 2561 และที่แก้ไขเพิ่มเติมถึง (ฉบับที่ 4) พ.ศ. 2566 กำหนดให้หน่วยตรวจสอบภายในจัดทำแผนการตรวจสอบประจำปีเพื่อเสนอต่อผู้บริหารท้องถิ่นพิจารณาอนุมัติ และแจ้งเวียนให้หน่วยรับตรวจทราบเพื่อเตรียมความพร้อมและให้ความร่วมมือในการปฏิบัติงานตรวจสอบภายใน นั้น

บัดนี้ ${meta.approverPosition} ได้พิจารณาอนุมัติแผนการตรวจสอบประจำปี ประจำปีงบประมาณ พ.ศ. ${selectedYear} เรียบร้อยแล้ว หน่วยตรวจสอบภายในจึงขอแจ้งเวียนแผนการตรวจสอบดังกล่าวพร้อมรายละเอียดประกอบขอบเขตการตรวจสอบมายังสำนัก/กอง เพื่อโปรดทราบและเตรียมความพร้อมด้านเอกสารหลักฐานประกอบการตรวจสอบ ทั้งนี้ เมื่อถึงกำหนดเวลาเข้าตรวจสอบในแต่ละกิจกรรม หน่วยตรวจสอบภายในจะมีหนังสือประสานแจ้งกำหนดวันเข้าตรวจสอบล่วงหน้าอีกครั้งหนึ่ง (ยกเว้นกรณีการตรวจนับเงินสดคงเหลือหรือการตรวจสอบกรณีพิเศษที่อาจดำเนินการโดยไม่แจ้งล่วงหน้า)

จึงเรียนมาเพื่อโปรดทราบและแจ้งเจ้าหน้าที่ผู้เกี่ยวข้องถือปฏิบัติต่อไป`
      },
      entrance_notice: {
        label: '3. แจ้งขอเข้าปฏิบัติงานตรวจสอบ (Entrance Letter)',
        docNo: defaultDocNo,
        subject: `ขอแจ้งกำหนดการเข้าตรวจสอบภายในและขอความอนุเคราะห์จัดเตรียมเอกสารหลักฐาน ประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: 'ผู้อำนวยการกองคลัง / หัวหน้าส่วนราชการที่เกี่ยวข้อง',
        enclosures: [],
        includeApprovalBlock: false,
        body: `ตามที่ ${meta.approverPosition} ได้พิจารณาอนุมัติแผนการตรวจสอบประจำปีงบประมาณ พ.ศ. ${selectedYear} เพื่อสอบทานความเพียงพอของระบบการควบคุมภายในและการปฏิบัติตามกฎหมาย ระเบียบ และหนังสือสั่งการที่เกี่ยวข้อง นั้น

เพื่อให้การปฏิบัติงานตรวจสอบภายในเป็นไปด้วยความเรียบร้อย ลดความซ้ำซ้อนในการจัดเตรียมเอกสาร และบรรลุวัตถุประสงค์ตามแผนการตรวจสอบฯ หน่วยตรวจสอบภายในจึงขอแจ้งกำหนดการเข้าปฏิบัติงานตรวจสอบภายใน ณ ส่วนราชการของท่าน และขอความอนุเคราะห์จัดเตรียมเอกสารหลักฐานประกอบการตรวจสอบ (PBC Checklist) ดังรายการต่อไปนี้
${pbcLines}

ทั้งนี้ หน่วยตรวจสอบภายในจะประสานงานกับเจ้าหน้าที่ผู้รับผิดชอบในการขอรับเอกสารและสอบถามข้อมูลเพิ่มเติมตามความเหมาะสมต่อไป จึงเรียนมาเพื่อโปรดพิจารณาและให้ความอนุเคราะห์`
      },
      capa_followup: {
        label: '4. ติดตามผลการแก้ไขข้อทักท้วง/ข้อเสนอแนะ (CAPA)',
        docNo: defaultDocNo,
        subject: `ขอติดตามผลการดำเนินการปรับปรุงแก้ไขตามข้อเสนอแนะการตรวจสอบภายใน ประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: `${meta.approverPosition} (ผ่าน ${meta.palatPosition})`,
        enclosures: [],
        includeApprovalBlock: true,
        body: `ตามที่หน่วยตรวจสอบภายในได้เสนอรายงานผลการตรวจสอบภายใน พร้อมข้อตรวจพบและข้อเสนอแนะเพื่อให้ส่วนราชการที่รับตรวจดำเนินการปรับปรุงแก้ไขข้อบกพร่องและรายงานผลภายในระยะเวลาที่กำหนด นั้น

บัดนี้ หน่วยตรวจสอบภายในได้ตรวจสอบสถานะการติดตามข้อทักท้วง (CAPA) ประจำปีงบประมาณ พ.ศ. ${selectedYear} ตามหลักเกณฑ์กระทรวงการคลังว่าด้วยมาตรฐานและหลักเกณฑ์ปฏิบัติการตรวจสอบภายในสำหรับหน่วยงานของรัฐ พ.ศ. 2561 และที่แก้ไขเพิ่มเติมถึง (ฉบับที่ 4) พ.ศ. 2566 พบว่ายังมีประเด็นที่อยู่ระหว่างดำเนินการปรับปรุงแก้ไข จำนวน ${openCapas.length} รายการ ดังนี้
${capaLines}

จึงเรียนมาเพื่อโปรดพิจารณาแจ้งส่วนราชการที่เกี่ยวข้องเร่งรัดดำเนินการปรับปรุงแก้ไขและรายงานผลการดำเนินการพร้อมแนบเอกสารหลักฐานให้หน่วยตรวจสอบภายในทราบเพื่อสอบทานปิดประเด็นต่อไป`
      },
      risk_report: {
        label: '5. รายงานผลการจัดทำแผนบริหารความเสี่ยง (ว 3482)',
        docNo: defaultDocNo,
        subject: `รายงานผลการจัดทำแผนการบริหารจัดการความเสี่ยง (แบบ บส.1 - บส.5) ประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: `${meta.approverPosition} (ผ่าน ${meta.palatPosition})`,
        enclosures: [`แบบรายงานการบริหารจัดการความเสี่ยง (แบบ บส.1 - บส.5) ประจำปีงบประมาณ พ.ศ. ${selectedYear}   จำนวน 1 ชุด`],
        includeApprovalBlock: true,
        body: `ตามหนังสือกระทรวงมหาดไทย ที่ มท 0805.2/ว 3482 ลงวันที่ 10 มิถุนายน 2564 เรื่อง แนวทางการบริหารจัดการความเสี่ยงสำหรับองค์กรปกครองส่วนท้องถิ่น กำหนดให้องค์กรปกครองส่วนท้องถิ่นจัดทำแผนการบริหารจัดการความเสี่ยง ติดตามประเมินผล และทบทวนแผนอย่างต่อเนื่อง นั้น

คณะทำงานบริหารจัดการความเสี่ยงและหน่วยตรวจสอบภายใน ${meta.orgName} ได้รวบรวมและสอบทานแบบรายงานการบริหารจัดการความเสี่ยง (แบบ บส.1 ถึง บส.5) ประจำปีงบประมาณ พ.ศ. ${selectedYear} จากทุกส่วนราชการ รวมทั้งสิ้น ${bs1Count} ประเด็นความเสี่ยง เรียบร้อยแล้ว

จึงเรียนมาเพื่อโปรดพิจารณาลงนามอนุมัติรายงานการบริหารจัดการความเสี่ยงประจำปีงบประมาณ พ.ศ. ${selectedYear} เพื่อประกาศใช้และรายงานต่อหน่วยงานที่เกี่ยวข้องตามระเบียบต่อไป`
      },
      audit_report: {
        label: '6. เสนอรายงานผลการตรวจสอบภายในต่อผู้บริหาร',
        docNo: defaultDocNo,
        subject: `รายงานผลการตรวจสอบภายใน ประจำปีงบประมาณ พ.ศ. ${selectedYear}`,
        recipient: `${meta.approverPosition} (ผ่าน ${meta.palatPosition})`,
        enclosures: [`รายงานผลการตรวจสอบภายใน ประจำปีงบประมาณ พ.ศ. ${selectedYear}   จำนวน 1 เล่ม`],
        includeApprovalBlock: true,
        body: `ตามแผนการตรวจสอบภายในประจำปีงบประมาณ พ.ศ. ${selectedYear} ที่ได้รับอนุมัติ หน่วยตรวจสอบภายในได้ดำเนินการตรวจสอบการปฏิบัติงาน การเงิน การบัญชี และระบบการควบคุมภายในของส่วนราชการตามหลักเกณฑ์กระทรวงการคลังว่าด้วยมาตรฐานและหลักเกณฑ์ปฏิบัติการตรวจสอบภายในสำหรับหน่วยงานของรัฐ พ.ศ. 2561 และที่แก้ไขเพิ่มเติมถึง (ฉบับที่ 4) พ.ศ. 2566 เสร็จสิ้นแล้ว นั้น

หน่วยตรวจสอบภายในจึงขอเสนอรายงานผลการตรวจสอบภายใน พร้อมข้อสังเกตและข้อเสนอแนะเชิงสร้างสรรค์ เพื่อยกระดับประสิทธิภาพการปฏิบัติงาน การบริหารความเสี่ยง และการกำกับดูแลกิจการที่ดีของ ${meta.orgName} รายละเอียดปรากฏตามเอกสารที่แนบมาพร้อมนี้

จึงเรียนมาเพื่อโปรดพิจารณาและสั่งการให้ส่วนราชการที่เกี่ยวข้องนำข้อเสนอแนะไปดำเนินการปรับปรุงแก้ไขต่อไป`
      }
    };
  }, [selectedYear, meta, annualPlans, capaFindings, riskManagement, pbcRequests]);

  const [selectedTemplateKey, setSelectedTemplateKey] = useState('approve_plan');
  const [docNo, setDocNo] = useState(templates.approve_plan.docNo);
  const [docDate, setDocDate] = useState(getTodayThaiDate());
  const [subject, setSubject] = useState(templates.approve_plan.subject);
  const [recipient, setRecipient] = useState(templates.approve_plan.recipient);
  const [enclosuresText, setEnclosuresText] = useState((templates.approve_plan.enclosures || []).join('\n'));
  const [bodyText, setBodyText] = useState(templates.approve_plan.body);
  const [includeApprovalBlock, setIncludeApprovalBlock] = useState(templates.approve_plan.includeApprovalBlock);
  const [isPolishing, setIsPolishing] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const applyTemplate = (key) => {
    const t = templates[key];
    if (!t) return;
    setSelectedTemplateKey(key);
    setDocNo(t.docNo);
    setSubject(t.subject);
    setRecipient(t.recipient);
    setEnclosuresText((t.enclosures || []).join('\n'));
    setBodyText(t.body);
    setIncludeApprovalBlock(!!t.includeApprovalBlock);
  };

  const handleAiPolish = async () => {
    if (!isGeminiConfigured()) {
      showToast('ยังไม่ได้ตั้งค่า Gemini API Key (สามารถใช้งานและแก้ไขร่างหนังสือได้ทันทีโดยไม่ต้องใช้ AI)');
      return;
    }
    setIsPolishing(true);
    try {
      const prompt = `ช่วยเกลาสำนวนบันทึกข้อความราชการไทยต่อไปนี้ให้สละสลวย ถูกต้องตามระเบียบสำนักนายกรัฐมนตรีว่าด้วยงานสารบรรณ โดยคงข้อเท็จจริง ตัวเลข และลำดับข้อเดิมไว้ครบถ้วน (ตอบกลับเฉพาะเนื้อหาบันทึกข้อความ ไม่ต้องใส่คำอธิบายเพิ่มเติม):\n\nเรื่อง ${subject}\n\n${bodyText}`;
      const polished = await callGeminiApi({ prompt });
      if (polished && polished.trim().length > 20) {
        setBodyText(polished.trim());
        showToast('✓ AI เกลาสำนวนหนังสือราชการเรียบร้อยแล้ว');
      }
    } catch (err) {
      showToast(`ไม่สามารถเรียก AI ได้: ${err.message}`);
    } finally {
      setIsPolishing(false);
    }
  };

  const parsedEnclosures = useMemo(
    () =>
      enclosuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    [enclosuresText]
  );

  const handleExportWord = async () => {
    setIsExporting(true);
    try {
      const paragraphs = bodyText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

      await exportSarabanMemoDocx({
        filename: `บันทึกข้อความ_${selectedTemplateKey}_ปี${selectedYear}.docx`,
        orgProfile,
        docNo,
        docDate,
        subject,
        recipient,
        enclosures: parsedEnclosures,
        paragraphs,
        includeApprovalBlock,
        useThaiDigits
      });
      showToast('✓ ดาวน์โหลดไฟล์ Word ทางการ (.docx ตราครุฑ + TH SarabunPSK 16pt) เรียบร้อยแล้ว');
    } catch (err) {
      showToast(`เกิดข้อผิดพลาดในการสร้างไฟล์ Word: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const fmt = (val) => formatSarabanText(val, useThaiDigits);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white dark:from-slate-900 dark:via-emerald-950/20 dark:to-slate-900 rounded-2xl p-6 border border-emerald-200/80 dark:border-emerald-900/40 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-2 bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-full px-3 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <FileText className="w-3.5 h-3.5" />
            <span>Auto Saraban • ระเบียบสำนักนายกรัฐมนตรีว่าด้วยงานสารบรรณ (ฉบับที่ ๔) พ.ศ. ๒๕๖๔</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
            ระบบร่างบันทึกข้อความราชการอัตโนมัติ (Official Saraban)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            ดึงข้อมูลจริงจากแผนตรวจสอบ, CAPA, บส.๑-๕ และ PBC สร้างบันทึกข้อความพร้อมตราครุฑทางการ 1.5 ซม. และส่งออก Word (.docx) มาตรฐานราชการ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={useThaiDigits}
              onChange={(e) => setUseThaiDigits(e.target.checked)}
              className="rounded text-emerald-600"
            />
            <span>ใช้เลขไทย (๐-๙)</span>
          </label>
          <button
            type="button"
            onClick={handleAiPolish}
            disabled={isPolishing}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
          >
            {isPolishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>ให้ AI เกลาสำนวนราชการ</span>
          </button>
          <button
            type="button"
            onClick={handleExportWord}
            disabled={isExporting}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shadow-xs"
          >
            {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>ดาวน์โหลด Word (.docx)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>พิมพ์</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Template Selector */}
      <div className="flex flex-wrap gap-2 no-print">
        {Object.entries(templates).map(([key, t]) => (
          <button
            key={key}
            type="button"
            onClick={() => applyTemplate(key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              selectedTemplateKey === key
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editor Pane */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 text-xs no-print">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-900 dark:text-slate-100">แก้ไขรายละเอียดหนังสือ</h3>
            <button
              type="button"
              onClick={() => applyTemplate(selectedTemplateKey)}
              className="text-blue-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>รีเซ็ตจากข้อมูลล่าสุด</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">ที่ (เลขหนังสือ)</label>
              <input
                type="text"
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">วันที่ (ไม่ต้องมีคำว่า "วันที่")</label>
              <input
                type="text"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">เรื่อง</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">เรียน</label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">สิ่งที่ส่งมาด้วย (ขึ้นบรรทัดใหม่เพื่อแยกข้อ ถ้าไม่มีปล่อยว่าง)</label>
            <textarea
              rows={2}
              value={enclosuresText}
              onChange={(e) => setEnclosuresText(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">เนื้อหา (เว้น 1 บรรทัดเพื่อขึ้นย่อหน้าใหม่)</label>
            <textarea
              rows={11}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 leading-relaxed"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeApprovalBlock}
                onChange={(e) => setIncludeApprovalBlock(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>แนบกรอบความเห็นปลัด / คำสั่งนายก</span>
            </label>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(fmt(`เรื่อง ${subject}\nเรียน ${recipient}\n\n${bodyText}`));
                showToast('✓ คัดลอกข้อความบันทึกข้อความแล้ว');
              }}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>คัดลอกข้อความทั้งหมด</span>
            </button>
          </div>
        </div>

        {/* Live Official A4 Preview */}
        <div className="saraban-page bg-white text-black rounded-2xl p-8 sm:p-10 border border-slate-300 shadow-md space-y-4 leading-relaxed">
          <SarabanMemoHeader
            orgProfile={orgProfile}
            docNo={docNo}
            docDate={docDate}
            subject={subject}
            recipient={recipient}
            enclosures={parsedEnclosures}
            useThaiDigits={useThaiDigits}
          />

          <div className="text-sm sm:text-base space-y-3 whitespace-pre-line pt-1">
            {bodyText
              .split(/\n\s*\n/)
              .map((p) => p.trim())
              .filter(Boolean)
              .map((para, idx) => (
                <p key={idx} className="indent-12 text-justify leading-relaxed">
                  {fmt(para)}
                </p>
              ))}
          </div>

          {/* Official Signature (ไม่มีคำว่า "ลงชื่อ") */}
          <div className="pt-8 flex justify-end text-sm sm:text-base">
            <div className="text-center w-72 space-y-1">
              <div className="pt-4">....................................................</div>
              <div>({fmt(meta.auditorName)})</div>
              <div>{fmt(meta.auditorPosition)}</div>
            </div>
          </div>

          {includeApprovalBlock && (
            <div className="pt-6 grid grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="border border-black p-3 space-y-2">
                <div className="font-bold">{fmt(`ความเห็น${meta.palatPosition}`)}</div>
                <div>[ &nbsp; ] เห็นควรอนุมัติ &nbsp;&nbsp; [ &nbsp; ] อื่น ๆ ...............</div>
                <div className="text-center pt-6 space-y-0.5">
                  <div>............................................</div>
                  <div>({fmt(meta.palatName)})</div>
                  <div>{fmt(meta.palatPosition)}</div>
                  <div>วันที่ ............/............/............</div>
                </div>
              </div>
              <div className="border border-black p-3 space-y-2">
                <div className="font-bold">คำสั่งผู้บริหารท้องถิ่น</div>
                <div>[ &nbsp; ] อนุมัติ &nbsp;&nbsp; [ &nbsp; ] ทราบ / ดำเนินการตามเสนอ</div>
                <div className="text-center pt-6 space-y-0.5">
                  <div>............................................</div>
                  <div>({fmt(meta.approverName)})</div>
                  <div>{fmt(meta.approverPosition)}</div>
                  <div>วันที่ ............/............/............</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
