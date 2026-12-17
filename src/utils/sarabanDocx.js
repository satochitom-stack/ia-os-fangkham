import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  ImageRun,
  AlignmentType,
  WidthType,
  BorderStyle,
  VerticalAlign,
  ShadingType,
  TableLayoutType
} from 'docx';

const THAI_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];

export function toThaiDigits(input = '') {
  return String(input).replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)]);
}

export function formatSarabanText(input = '', useThaiDigits = true) {
  const str = String(input ?? '');
  if (!useThaiDigits) return str;
  // Preserve URLs / English IDs if explicitly formatted? Here we convert digits cleanly
  return toThaiDigits(str);
}

export function getSarabanOrgMeta(orgProfile = {}) {
  const orgName = orgProfile?.name?.trim() || 'องค์การบริหารส่วนตำบลฝางคำ';
  const agencyName = orgProfile?.agencyName?.trim() || 'หน่วยตรวจสอบภายใน';
  const district = orgProfile?.district?.trim() || 'อำเภอสิรินธร';
  const province = orgProfile?.province?.trim() || 'จังหวัดอุบลราชธานี';
  const fullAgencyLine = `${agencyName} ${orgName} ${district} ${province}`.replace(/\s+/g, ' ').trim();
  const docCode = orgProfile?.docCode?.trim() || 'อบ ๘๕๑๐๖';

  const rawAuditor = orgProfile?.auditorName?.trim() || '';
  const auditorName =
    rawAuditor && rawAuditor !== 'หน่วยตรวจสอบภายใน'
      ? rawAuditor
      : 'นายศุภมงคล ธรรมพิทักษ์';
  const auditorPosition = orgProfile?.auditorPosition?.trim() || 'นักวิชาการตรวจสอบภายในปฏิบัติการ';

  const palatName = orgProfile?.palatName?.trim() || 'นายชาญชัย อักโข';
  const palatPosition = orgProfile?.palatPosition?.trim() || `ปลัด${orgName}`;
  const approverName = orgProfile?.approverName?.trim() || 'นายจรูญ ธรรมพิทักษ์';
  const approverPosition = orgProfile?.approverPosition?.trim() || `นายก${orgName}`;

  return {
    orgName,
    agencyName,
    district,
    province,
    fullAgencyLine,
    docCode,
    auditorName,
    auditorPosition,
    palatName,
    palatPosition,
    approverName,
    approverPosition
  };
}

const SARABUN_FONT = {
  ascii: 'TH SarabunPSK',
  hAnsi: 'TH SarabunPSK',
  cs: 'TH SarabunPSK',
  eastAsia: 'TH SarabunPSK'
};

function makeRun(text, { size = 32, bold = false, italic = false, color = '000000' } = {}) {
  return new TextRun({
    text: String(text ?? ''),
    font: SARABUN_FONT,
    size, // half-points: 32 = 16pt, 58 = 29pt
    bold,
    italic,
    color
  });
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER
};

const THIN_BORDER = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const THIN_BORDERS = {
  top: THIN_BORDER,
  bottom: THIN_BORDER,
  left: THIN_BORDER,
  right: THIN_BORDER,
  insideHorizontal: THIN_BORDER,
  insideVertical: THIN_BORDER
};

async function loadGarudaBytes() {
  try {
    const res = await fetch('/garuda.png');
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * สร้างและดาวน์โหลดไฟล์บันทึกข้อความ (.docx) มาตรฐานระเบียบสำนักนายกรัฐมนตรีว่าด้วยงานสารบรรณ
 * - ขนาดหน้ากระดาษ A4 แนวตั้ง
 * - ขอบบน 2.5 ซม., ซ้าย 3.0 ซม., ขวา 2.0 ซม., ล่าง 2.0 ซม.
 * - ฟอนต์ TH SarabunPSK 16pt (หัวเรื่องบันทึกข้อความ 29pt หนา)
 * - ตราครุฑทางการสูง 1.5 ซม. (57 px) ด้านบนซ้าย
 * - ไม่มีเครื่องหมาย : หลังหัวข้อ และไม่มีช่องโทรศัพท์
 */
export async function exportSarabanMemoDocx({
  filename = 'บันทึกข้อความ.docx',
  orgProfile = {},
  docNo = '',
  docDate = '',
  subject = '',
  recipient = '',
  enclosures = [],
  paragraphs = [],
  sections = [],
  table = null,
  includeApprovalBlock = false,
  approvalComments = null,
  useThaiDigits = true,
  customMeta = null
}) {
  const meta = customMeta ? { ...getSarabanOrgMeta(orgProfile), ...customMeta } : getSarabanOrgMeta(orgProfile);
  const fmt = (val) => formatSarabanText(val, useThaiDigits);
  const resolvedDocNo = docNo || `${meta.docCode}/............`;

  const garudaBuffer = await loadGarudaBytes();
  // 1.5 cm at 96 DPI ≈ 57 px; source garuda.png is 363 x 374 -> width ≈ 55 px
  const garudaHeightPx = 57;
  const garudaWidthPx = 55;

  const children = [];

  // 1. Top Header Table: Left Garuda (1.5 cm) + Center "บันทึกข้อความ" (29pt Bold)
  const titleHeaderTable = new Table({
    width: { size: 9071, type: WidthType.DXA }, // 16 cm content width
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 1700, type: WidthType.DXA },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.BOTTOM,
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: garudaBuffer
                  ? [
                      new ImageRun({
                        data: garudaBuffer,
                        transformation: { width: garudaWidthPx, height: garudaHeightPx },
                        type: 'png'
                      })
                    ]
                  : []
              })
            ]
          }),
          new TableCell({
            width: { size: 5671, type: WidthType.DXA },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 120, after: 60 },
                children: [makeRun('บันทึกข้อความ', { size: 58, bold: true })]
              })
            ]
          }),
          new TableCell({
            width: { size: 1700, type: WidthType.DXA },
            borders: NO_BORDERS,
            children: [new Paragraph({ children: [] })]
          })
        ]
      })
    ]
  });
  children.push(titleHeaderTable);

  // 2. ส่วนราชการ (ไม่มีเครื่องหมาย : และไม่มีโทรศัพท์)
  children.push(
    new Paragraph({
      spacing: { before: 100, after: 40, line: 276 },
      children: [
        makeRun('ส่วนราชการ   ', { size: 32, bold: true }),
        makeRun(fmt(meta.fullAgencyLine), { size: 32, bold: false })
      ]
    })
  );

  // 3. ที่ และ วันที่ (ตารางไร้ขอบ 2 คอลัมน์)
  children.push(
    new Table({
      width: { size: 9071, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 4535, type: WidthType.DXA },
              borders: NO_BORDERS,
              margins: { top: 0, bottom: 20, left: 0, right: 80 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 40, line: 276 },
                  children: [
                    makeRun('ที่   ', { size: 32, bold: true }),
                    makeRun(fmt(resolvedDocNo), { size: 32, bold: false })
                  ]
                })
              ]
            }),
            new TableCell({
              width: { size: 4536, type: WidthType.DXA },
              borders: NO_BORDERS,
              margins: { top: 0, bottom: 20, left: 80, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 40, line: 276 },
                  children: [
                    makeRun('วันที่   ', { size: 32, bold: true }),
                    makeRun(fmt(docDate || '............ .......................... พ.ศ. ๒๕๗๐'), { size: 32, bold: false })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  );

  // 4. เรื่อง (มีเส้นใต้คั่นตามแบบสารบรรณ)
  children.push(
    new Paragraph({
      spacing: { before: 20, after: 120, line: 276 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 8, color: '000000', space: 4 }
      },
      children: [
        makeRun('เรื่อง   ', { size: 32, bold: true }),
        makeRun(fmt(subject), { size: 32, bold: false })
      ]
    })
  );

  // 5. เรียน
  children.push(
    new Paragraph({
      spacing: { before: 100, after: enclosures && enclosures.length > 0 ? 60 : 120, line: 276 },
      children: [
        makeRun('เรียน   ', { size: 32, bold: true }),
        makeRun(fmt(recipient), { size: 32, bold: false })
      ]
    })
  );

  // 6. สิ่งที่ส่งมาด้วย (ถ้ามี)
  if (Array.isArray(enclosures) && enclosures.length > 0) {
    enclosures.forEach((enc, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 0, after: idx === enclosures.length - 1 ? 120 : 20, line: 276 },
          indent: idx === 0 ? undefined : { left: 1700 },
          children: [
            makeRun(idx === 0 ? 'สิ่งที่ส่งมาด้วย   ' : '', { size: 32, bold: true }),
            makeRun(fmt(enc), { size: 32, bold: false })
          ]
        })
      );
    });
  }

  // 7. เนื้อหาบันทึกข้อความ (ย่อหน้าแรก 2.5 ซม. = 1417 twips)
  paragraphs.forEach((pItem) => {
    if (typeof pItem === 'string') {
      const lines = pItem.split('\n');
      const runs = [];
      lines.forEach((line, lIdx) => {
        if (lIdx > 0) runs.push(new TextRun({ break: 1 }));
        runs.push(makeRun(fmt(line), { size: 32 }));
      });
      children.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          indent: { firstLine: 1417 },
          spacing: { before: 0, after: 100, line: 276 },
          children: runs
        })
      );
    } else if (pItem && typeof pItem === 'object') {
      const lines = String(pItem.text || '').split('\n');
      const runs = [];
      lines.forEach((line, lIdx) => {
        if (lIdx > 0) runs.push(new TextRun({ break: 1 }));
        runs.push(makeRun(fmt(line), { size: pItem.size || 32, bold: !!pItem.bold }));
      });
      children.push(
        new Paragraph({
          alignment: pItem.align === 'left' ? AlignmentType.LEFT : AlignmentType.BOTH,
          indent: pItem.noIndent ? undefined : { firstLine: pItem.firstLine ?? 1417, left: pItem.left ?? 0 },
          spacing: { before: pItem.spaceBefore ?? 0, after: pItem.spaceAfter ?? 100, line: 276 },
          children: runs
        })
      );
    }
  });

  // 8. ตารางประกอบในเอกสาร (ถ้ามี)
  if (table && Array.isArray(table.headers) && Array.isArray(table.rows) && table.rows.length > 0) {
    const colCount = table.headers.length;
    const defaultColWidth = Math.floor(9071 / colCount);
    const colWidths = table.widths || table.headers.map(() => defaultColWidth);

    const headerRow = new TableRow({
      tableHeader: true,
      children: table.headers.map((h, idx) =>
        new TableCell({
          width: { size: colWidths[idx] || defaultColWidth, type: WidthType.DXA },
          borders: THIN_BORDERS,
          shading: { fill: 'E8EEF5', type: ShadingType.CLEAR },
          margins: { top: 60, bottom: 60, left: 80, right: 80 },
          verticalAlign: VerticalAlign.CENTER,
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0 },
              children: [makeRun(fmt(h), { size: 28, bold: true })]
            })
          ]
        })
      )
    });

    const dataRows = table.rows.map(
      (r) =>
        new TableRow({
          cantSplit: true,
          children: r.map((val, idx) =>
            new TableCell({
              width: { size: colWidths[idx] || defaultColWidth, type: WidthType.DXA },
              borders: THIN_BORDERS,
              margins: { top: 50, bottom: 50, left: 80, right: 80 },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                  spacing: { before: 0, after: 0, line: 260 },
                  children: [makeRun(fmt(val ?? '-'), { size: 28, bold: false })]
                })
              ]
            })
          )
        })
    );

    children.push(
      new Table({
        width: { size: 9071, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: THIN_BORDERS,
        rows: [headerRow, ...dataRows]
      })
    );
    children.push(new Paragraph({ spacing: { before: 80, after: 40 }, children: [] }));
  }

  // 9. หัวข้อเพิ่มเติม (เช่น วัตถุประสงค์/ข้อตรวจพบ หรือ ส่วนที่ 1-3)
  if (Array.isArray(sections) && sections.length > 0) {
    sections.forEach((sec) => {
      if (sec.heading) {
        children.push(
          new Paragraph({
            spacing: { before: 140, after: 40, line: 276 },
            children: [makeRun(fmt(sec.heading), { size: 32, bold: true })]
          })
        );
      }
      (sec.items || []).forEach((item) => {
        children.push(
          new Paragraph({
            alignment: AlignmentType.BOTH,
            indent: { left: 720 },
            spacing: { before: 0, after: 60, line: 276 },
            children: [makeRun(fmt(item), { size: 30 })]
          })
        );
      });
    });
  }

  // 10. บล็อกลงนามผู้เสนอ (ตามระเบียบงานสารบรรณ: ไม่มีคำว่า "ลงชื่อ")
  children.push(
    new Table({
      width: { size: 9071, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 4200, type: WidthType.DXA },
              borders: NO_BORDERS,
              children: [new Paragraph({ children: [] })]
            }),
            new TableCell({
              width: { size: 4871, type: WidthType.DXA },
              borders: NO_BORDERS,
              children: [
                new Paragraph({ spacing: { before: 360, after: 20 }, children: [] }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20, line: 276 },
                  children: [makeRun('....................................................', { size: 32 })]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20, line: 276 },
                  children: [makeRun(`(${fmt(meta.auditorName)})`, { size: 32 })]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 40, line: 276 },
                  children: [makeRun(fmt(meta.auditorPosition), { size: 32 })]
                })
              ]
            })
          ]
        })
      ]
    })
  );

  // 11. บล็อกความเห็นปลัด & คำสั่งนายก (ไม่มีคำว่า "ลงชื่อ", รูปแบบมาตรฐานราชการ)
  if (includeApprovalBlock) {
    const palatNote = approvalComments?.palatNote || '[   ] เห็นควรอนุมัติ     [   ] อื่น ๆ ........................................';
    const mayorNote = approvalComments?.mayorNote || '[   ] อนุมัติ     [   ] ทราบ / ดำเนินการตามเสนอ';

    children.push(new Paragraph({ spacing: { before: 240, after: 60 }, children: [] }));
    children.push(
      new Table({
        width: { size: 9071, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: THIN_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 4535, type: WidthType.DXA },
                borders: THIN_BORDERS,
                margins: { top: 100, bottom: 100, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 60 },
                    children: [makeRun(fmt(`ความเห็น${meta.palatPosition}`), { size: 30, bold: true })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 260 },
                    children: [makeRun(fmt(palatNote), { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun('....................................................', { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun(`(${fmt(meta.palatName)})`, { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun(fmt(meta.palatPosition), { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [makeRun('วันที่ ............/............/............', { size: 28 })]
                  })
                ]
              }),
              new TableCell({
                width: { size: 4536, type: WidthType.DXA },
                borders: THIN_BORDERS,
                margins: { top: 100, bottom: 100, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 60 },
                    children: [makeRun('คำสั่งผู้บริหารท้องถิ่น', { size: 30, bold: true })]
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 260 },
                    children: [makeRun(fmt(mayorNote), { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun('....................................................', { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun(`(${fmt(meta.approverName)})`, { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [makeRun(fmt(meta.approverPosition), { size: 30 })]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [makeRun('วันที่ ............/............/............', { size: 28 })]
                  })
                ]
              })
            ]
          })
        ]
      })
    );
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'TH SarabunPSK',
            size: 32,
            color: '000000'
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 21.0 cm
              height: 16838 // A4 29.7 cm
            },
            margin: {
              top: 1417, // 2.5 cm
              right: 1134, // 2.0 cm
              bottom: 1134, // 2.0 cm
              left: 1701 // 3.0 cm
            }
          }
        },
        children
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.docx') ? filename : `${filename}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
