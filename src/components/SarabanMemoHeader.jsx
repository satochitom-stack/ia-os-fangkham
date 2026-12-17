import React from 'react';
import { formatSarabanText, getSarabanOrgMeta } from '../utils/sarabanDocx';

/**
 * หัวบันทึกข้อความมาตรฐานตามระเบียบสำนักนายกรัฐมนตรีว่าด้วยงานสารบรรณ พ.ศ. 2526 และที่แก้ไขเพิ่มเติม
 * - ตราครุฑทางการสูง 1.5 ซม. (56px) ด้านบนซ้าย
 * - หัวข้อ "บันทึกข้อความ" ขนาดใหญ่ตรงกลาง
 * - ไม่มีเครื่องหมายทวิภาค (:) หลัง ส่วนราชการ / ที่ / วันที่ / เรื่อง / เรียน
 * - ไม่มีช่องโทรศัพท์ในส่วนหัวบันทึกข้อความ
 * - มีเส้นคั่นหนาใต้บรรทัด "เรื่อง"
 */
export default function SarabanMemoHeader({
  orgProfile = {},
  docNo = '',
  docDate = '',
  subject = '',
  recipient = '',
  enclosures = [],
  useThaiDigits = true
}) {
  const meta = getSarabanOrgMeta(orgProfile);
  const fmt = (v) => formatSarabanText(v, useThaiDigits);
  const resolvedDocNo = docNo || `${meta.docCode}/............`;

  return (
    <div className="space-y-2 text-black dark:text-slate-100">
      {/* Row 1: Garuda Emblem 1.5cm (top-left) + บันทึกข้อความ (center) */}
      <div className="grid grid-cols-12 items-end pb-1">
        <div className="col-span-2 flex justify-start">
          <img
            src="/garuda.png"
            alt="ตราครุฑ"
            className="h-[56px] w-auto object-contain select-none"
          />
        </div>
        <div className="col-span-8 text-center">
          <h1 className="text-[26px] sm:text-[29px] font-bold tracking-wide leading-none text-black dark:text-white">
            บันทึกข้อความ
          </h1>
        </div>
        <div className="col-span-2" />
      </div>

      {/* Row 2: ส่วนราชการ (ไม่มี :) */}
      <div className="text-sm sm:text-base leading-snug pt-1">
        <span className="font-bold">ส่วนราชการ</span>
        <span className="inline-block w-4" />
        <span>{fmt(meta.fullAgencyLine)}</span>
      </div>

      {/* Row 3: ที่ และ วันที่ (ไม่มี :) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm sm:text-base leading-snug">
        <div>
          <span className="font-bold">ที่</span>
          <span className="inline-block w-4" />
          <span>{fmt(resolvedDocNo)}</span>
        </div>
        <div>
          <span className="font-bold">วันที่</span>
          <span className="inline-block w-4" />
          <span>{fmt(docDate || '............ .......................... พ.ศ. ๒๕๗๐')}</span>
        </div>
      </div>

      {/* Row 4: เรื่อง + เส้นคั่นใต้บรรทัดเรื่อง */}
      <div className="text-sm sm:text-base leading-snug border-b-[1.5px] border-black dark:border-slate-500 pb-2">
        <span className="font-bold">เรื่อง</span>
        <span className="inline-block w-4" />
        <span>{fmt(subject)}</span>
      </div>

      {/* Row 5: เรียน (ไม่มี :) */}
      {recipient && (
        <div className="text-sm sm:text-base leading-snug pt-2">
          <span className="font-bold">เรียน</span>
          <span className="inline-block w-4" />
          <span>{fmt(recipient)}</span>
        </div>
      )}

      {/* Optional: สิ่งที่ส่งมาด้วย */}
      {Array.isArray(enclosures) && enclosures.length > 0 && (
        <div className="text-sm sm:text-base leading-snug pt-0.5 space-y-0.5">
          {enclosures.map((item, idx) => (
            <div key={idx} className={idx === 0 ? '' : 'pl-[7.8rem]'}>
              {idx === 0 && (
                <>
                  <span className="font-bold">สิ่งที่ส่งมาด้วย</span>
                  <span className="inline-block w-3" />
                </>
              )}
              <span>{fmt(item)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
