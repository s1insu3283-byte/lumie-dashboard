import React, { useState } from 'react';
import { Store, Garment } from '../types/store';

interface TopCategoryBarProps {
  stores: Store[];
  garments: Garment[];
  selectedGarmentId: string | null;
  onAddStore: (name: string) => void;
  onDeleteStore: (id: string) => void;
  onOpenStoreDashboard: (storeId: string) => void;
  onAddGarment: (name: string) => void;
  onSelectGarment: (id: string) => void;
  onDeleteGarment: (id: string) => void;
}

export const TopCategoryBar: React.FC<TopCategoryBarProps> = ({
  stores,
  garments,
  selectedGarmentId,
  onAddStore,
  onDeleteStore,
  onOpenStoreDashboard,
  onAddGarment,
  onSelectGarment,
  onDeleteGarment,
}) => {
  const [newStoreName, setNewStoreName] = useState('');
  const [newGarmentName, setNewGarmentName] = useState('');

  const handleStoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    onAddStore(newStoreName.trim());
    setNewStoreName('');
  };

  const handleGarmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGarmentName.trim()) return;
    onAddGarment(newGarmentName.trim());
    setNewGarmentName('');
  };

  return (
    <div className="space-y-3 mb-6">
      {/* 1. 맨 위: 매장별 카테고리 (클릭 시 매장 대시보드로 이동) */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <span>🏪</span> 매장별 카테고리
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              매장을 클릭하면 해당 매장의 주문 대시보드 페이지로 이동합니다.
            </p>
          </div>
          <form onSubmit={handleStoreSubmit} className="flex gap-2">
            <input
              type="text"
              value={newStoreName}
              onChange={(e) => setNewStoreName(e.target.value)}
              placeholder="새 매장명 입력"
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition active:scale-95"
            >
              + 매장 추가
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {stores.length === 0 ? (
            <span className="text-xs text-slate-400">등록된 매장이 없습니다. 매장을 추가해 주세요.</span>
          ) : (
            stores.map((store) => (
              <div
                key={store.id}
                className="group inline-flex items-center rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/30 overflow-hidden shadow-xs hover:shadow-sm transition"
              >
                <button
                  type="button"
                  onClick={() => onOpenStoreDashboard(store.id)}
                  className="px-3 py-1.5 text-sm font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition flex items-center gap-1.5"
                >
                  <span>{store.name}</span>
                  <span className="text-xs opacity-70">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteStore(store.id)}
                  title="매장 삭제"
                  className="px-2 py-1.5 text-xs text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2. 그 아래: 의류(이름별) 카테고리 */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <span>👕</span> 의류별(이름별) 카테고리
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              단가를 계산할 의류 이름을 추가하고 선택하세요. 의류별로 원가 계산 데이터가 각각 저장됩니다.
            </p>
          </div>
          <form onSubmit={handleGarmentSubmit} className="flex gap-2">
            <input
              type="text"
              value={newGarmentName}
              onChange={(e) => setNewGarmentName(e.target.value)}
              placeholder="의류 이름 입력 (예: 오버핏 맨투맨)"
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition active:scale-95"
            >
              + 의류 추가
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {garments.length === 0 ? (
            <span className="text-xs text-slate-400">등록된 의류가 없습니다. 의류 이름을 추가해 주세요.</span>
          ) : (
            garments.map((garment) => {
              const isSelected = garment.id === selectedGarmentId;
              return (
                <div
                  key={garment.id}
                  className={`inline-flex items-center rounded-lg border overflow-hidden transition shadow-xs ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-600 text-white ring-2 ring-emerald-500/30'
                      : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectGarment(garment.id)}
                    className="px-3 py-1.5 text-sm font-semibold flex items-center gap-1.5"
                  >
                    {isSelected && <span className="text-xs">✓</span>}
                    <span>{garment.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGarment(garment.id)}
                    title="의류 삭제"
                    className={`px-2 py-1.5 text-xs transition ${
                      isSelected
                        ? 'text-emerald-100 hover:text-white hover:bg-emerald-700'
                        : 'text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30'
                    }`}
                  >
                    ✕
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
