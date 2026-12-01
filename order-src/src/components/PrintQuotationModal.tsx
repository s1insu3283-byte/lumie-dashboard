import React, { useState } from 'react';
import { CompanyInfo, CostItem } from '../types';
import { CATEGORY_LABELS, formatCurrency, getEffectiveQty, getItemSubtotal } from '../utils/calculator';
import { Printer, X, Building, Check, FileDown } from 'lucide-react';
import lumieLogo from '../assets/lumie_logo.jpeg';

interface PrintQuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  productName: string;
  styleNo: string;
  clientName: string;
  orderQty: number;
  items: CostItem[];
  unitCost: number;
  sellingPrice: number;
  applyVat: boolean;
}

export const PrintQuotationModal: React.FC<PrintQuotationModalProps> = ({
  isOpen,
  onClose,
  productName,
  styleNo,
  clientName,
  orderQty,
  items,
  sellingPrice,
  applyVat,
}) => {
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    name: '(주)루미 인터내셔널 (LUMIE International)',
    representative: '신인수',
    bizNumber: '211-88-94301',
    address: '서울특별시 성동구 성수이로 88 루미타워 5F (대만·홍콩 수출사업부)',
    contact: '02-2234-8899 / +886-2-8765-4321',
    email: 'global@lumie-fashion.com',
  });

  const [isEditingCompany, setIsEditingCompany] = useState(false);

  if (!isOpen) return null;

  const totalSupplyAmount = sellingPrice * orderQty;
  const vatAmount = applyVat ? Math.round(totalSupplyAmount * 0.1) : 0;
  const grandTotalAmount = totalSupplyAmount + vatAmount;

  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-lumie-dark/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:static">
      <div className="bg-white dark:bg-[#251A13] rounded-2xl max-w-4xl w-full shadow-2xl border border-lumie-border dark:border-[#4A3525] overflow-hidden print:border-none print:shadow-none print:max-w-none print:w-full print:rounded-none">
        {/* 모달 상단 툴바 (인쇄 시 숨김) */}
        <div className="p-4 bg-lumie-dark text-white flex items-center justify-between print:hidden border-b border-[#5A3E2B]">
          <div className="flex items-center gap-2">
            <Printer size={18} className="text-lumie-camel" />
            <h3 className="font-bold text-sm">루미(LUMIE) 정식 의류 견적서 미리보기 (인쇄 / PDF 저장)</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditingCompany(!isEditingCompany)}
              className="flex items-center gap-1 px-3 py-1.5 bg-[#5A3E2B] hover:bg-[#6D4C35] rounded-lg text-xs font-semibold text-lumie-cream transition-colors"
            >
              <Building size={14} />
              <span>{isEditingCompany ? '공급자 정보 완료' : '공급자 정보 수정'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-lumie-camel hover:bg-lumie-terracotta text-white rounded-lg text-xs font-bold shadow-md transition-all active:scale-95"
            >
              <FileDown size={15} />
              <span>인쇄 / PDF 다운로드</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-white rounded-lg transition-colors ml-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 공급자 정보 편집 패널 (토글 시 표시, 인쇄 시 숨김) */}
        {isEditingCompany && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 print:hidden text-xs">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">공급자(자사) 정보 설정</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-500 block mb-1">상호(회사명)</label>
                <input
                  type="text"
                  value={companyInfo.name}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, name: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">대표자명</label>
                <input
                  type="text"
                  value={companyInfo.representative}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, representative: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">사업자등록번호</label>
                <input
                  type="text"
                  value={companyInfo.bizNumber}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, bizNumber: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">사업장 주소</label>
                <input
                  type="text"
                  value={companyInfo.address}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, address: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">대표 전화번호</label>
                <input
                  type="text"
                  value={companyInfo.contact}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, contact: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">이메일</label>
                <input
                  type="text"
                  value={companyInfo.email}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, email: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-slate-900 border rounded-md"
                />
              </div>
            </div>
          </div>
        )}

        {/* 인쇄 본문 영역 (A4 사이즈 최적화) */}
        <div id="print-area" className="p-8 sm:p-12 text-slate-900 bg-white min-h-[800px]">
          {/* 견적서 상단 헤더 & 로고 */}
          <div className="flex items-center justify-between pb-6 mb-8 border-b-2 border-lumie-dark">
            <div className="flex items-center gap-3">
              <img src={lumieLogo} alt="LUMIE 로고" className="w-12 h-12 object-contain rounded-lg border border-lumie-border shadow-xs" />
              <div>
                <div className="text-xs font-black tracking-widest text-lumie-camel uppercase">LUMIE FASHION GROUP</div>
                <div className="text-[11px] text-stone-500 font-medium">대만 · 홍콩 수출 글로벌 파트너스</div>
              </div>
            </div>
            <div className="text-right">
              <h1 className="text-3xl font-black tracking-widest text-lumie-dark uppercase">
                견 적 서
              </h1>
              <p className="text-[10px] text-lumie-camel tracking-wider mt-0.5 font-bold">OFFICIAL QUOTATION / ESTIMATE SHEET</p>
            </div>
          </div>

          {/* 발신 / 수신 정보 테이블 */}
          <div className="grid grid-cols-2 gap-6 mb-8 text-xs">
            {/* 수신인 (고객사) */}
            <div className="border border-lumie-border rounded-xl p-4 bg-lumie-cream/40">
              <span className="text-[10px] font-bold text-lumie-camel uppercase tracking-wider block mb-2">
                공급받는자 (귀하)
              </span>
              <div className="text-lg font-bold text-lumie-dark mb-1">
                {clientName || '(주)거래처 고객사'} 귀하
              </div>
              <p className="text-stone-600 leading-relaxed">
                아래와 같이 의류 완제품 제작에 관한 견적을 제출합니다.
              </p>
              <div className="mt-3 pt-3 border-t border-lumie-border/60 space-y-1">
                <div><span className="font-semibold text-stone-500">견적일자:</span> {today}</div>
                <div><span className="font-semibold text-stone-500">품목명:</span> {productName || '의류 샘플'}</div>
                {styleNo && <div><span className="font-semibold text-stone-500">스타일번호:</span> {styleNo}</div>}
              </div>
            </div>

            {/* 발신인 (공급자) */}
            <div className="border border-lumie-border rounded-xl p-4 bg-white">
              <span className="text-[10px] font-bold text-lumie-camel uppercase tracking-wider block mb-2">
                공급자 정보 (LUMIE INTERNATIONAL)
              </span>
              <table className="w-full text-stone-700">
                <tbody>
                  <tr>
                    <td className="w-20 font-semibold py-0.5 text-stone-500">상호</td>
                    <td className="font-bold text-lumie-dark">{companyInfo.name}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold py-0.5 text-stone-500">등록번호</td>
                    <td>{companyInfo.bizNumber}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold py-0.5 text-stone-500">대표자</td>
                    <td>{companyInfo.representative} (인)</td>
                  </tr>
                  <tr>
                    <td className="font-semibold py-0.5 text-stone-500">사업장</td>
                    <td>{companyInfo.address}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold py-0.5 text-stone-500">연락처</td>
                    <td>{companyInfo.contact}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 총 견적 금액 요약 바 */}
          <div className="bg-lumie-dark text-white p-4 rounded-xl flex items-center justify-between mb-6 shadow-xs border border-[#5A3E2B]">
            <div className="text-sm font-bold text-lumie-cream">
              총 견적 금액 ({applyVat ? 'VAT 10% 포함' : 'VAT 별도'})
            </div>
            <div className="text-2xl font-black text-amber-300">
              ₩ {formatCurrency(grandTotalAmount)} 원정
            </div>
          </div>

          {/* 명세 테이블 */}
          <table className="w-full text-xs border-collapse mb-8">
            <thead>
              <tr className="bg-lumie-cream/80 border-y-2 border-lumie-camel text-lumie-dark font-bold">
                <th className="py-2.5 px-3 text-left">No.</th>
                <th className="py-2.5 px-3 text-left">품목 및 세부 내역</th>
                <th className="py-2.5 px-3 text-center">구분</th>
                <th className="py-2.5 px-3 text-center">단위</th>
                <th className="py-2.5 px-3 text-right">소요량(로스포함)</th>
                <th className="py-2.5 px-3 text-right">단가 (원)</th>
                <th className="py-2.5 px-3 text-right">1벌 원가</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lumie-border">
              {items.map((item, index) => {
                const effectiveQty = getEffectiveQty(item.qty, item.lossPercent);
                const subtotal = getItemSubtotal(item);
                return (
                  <tr key={item.id} className="text-stone-800">
                    <td className="py-2 px-3 text-stone-400 text-center">{index + 1}</td>
                    <td className="py-2 px-3 font-semibold">{item.name}</td>
                    <td className="py-2 px-3 text-center text-stone-500">
                      {CATEGORY_LABELS[item.category]?.name || '기타'}
                    </td>
                    <td className="py-2 px-3 text-center">{item.unit}</td>
                    <td className="py-2 px-3 text-right">
                      {effectiveQty.toFixed(2)}
                      {item.lossPercent > 0 && (
                        <span className="text-[10px] text-stone-400 ml-1">({item.lossPercent}%)</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">{formatCurrency(item.price)}</td>
                    <td className="py-2 px-3 text-right font-bold">{formatCurrency(subtotal)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-lumie-border bg-stone-50 font-bold">
                <td colSpan={6} className="py-2.5 px-3 text-right text-stone-600">
                  1벌당 생산 원가 합계
                </td>
                <td className="py-2.5 px-3 text-right text-lumie-dark font-extrabold">
                  {formatCurrency(items.reduce((s, i) => s + getItemSubtotal(i), 0))} 원
                </td>
              </tr>
              <tr className="border-t border-lumie-border bg-amber-50/50 font-bold">
                <td colSpan={6} className="py-2.5 px-3 text-right text-lumie-dark">
                  1벌당 공급 단가 (마진 반영)
                </td>
                <td className="py-2.5 px-3 text-right text-lumie-camel font-black">
                  {formatCurrency(sellingPrice)} 원
                </td>
              </tr>
              <tr className="border-t border-lumie-border bg-stone-50 font-bold">
                <td colSpan={6} className="py-2.5 px-3 text-right text-stone-700">
                  총 공급가액 ({orderQty.toLocaleString()} 장 기준)
                </td>
                <td className="py-2.5 px-3 text-right text-lumie-dark font-extrabold">
                  {formatCurrency(totalSupplyAmount)} 원
                </td>
              </tr>
              {applyVat && (
                <tr className="border-t border-lumie-border bg-stone-50 font-bold">
                  <td colSpan={6} className="py-2.5 px-3 text-right text-stone-600">
                    부가가치세 (VAT 10%)
                  </td>
                  <td className="py-2.5 px-3 text-right text-stone-700 font-extrabold">
                    {formatCurrency(vatAmount)} 원
                  </td>
                </tr>
              )}
              <tr className="border-t-2 border-lumie-dark bg-lumie-dark text-white font-bold">
                <td colSpan={6} className="py-3 px-3 text-right text-sm text-lumie-cream">
                  최종 합계 금액 (VAT 포함)
                </td>
                <td className="py-3 px-3 text-right text-amber-300 text-base font-black">
                  {formatCurrency(grandTotalAmount)} 원
                </td>
              </tr>
            </tfoot>
          </table>

          {/* 견적 유효기간 및 특기사항 */}
          <div className="border border-lumie-border rounded-xl p-4 text-xs text-stone-600 bg-lumie-cream/30 space-y-1">
            <div className="font-bold text-lumie-dark mb-1 flex items-center gap-1">
              <Check size={14} className="text-lumie-camel" />
              <span>견적 조건 및 특기 사항</span>
            </div>
            <div>1. 본 견적서는 제출일로부터 15일간 유효합니다.</div>
            <div>2. 원단 및 부자재 시세 변동 및 샘플 컨펌 후 패턴 변경 시 단가가 재조정될 수 있습니다.</div>
            <div>3. 결제 조건: 발주 시 계약금 50%, 완제품 출고 시 잔금 50% 지급 기준입니다.</div>
            <div>4. 해외 배송 (대만 타이베이 / 홍콩 센트럴) 및 통관 제반 비용 협의 가능.</div>
          </div>
        </div>
      </div>
    </div>
  );
};
