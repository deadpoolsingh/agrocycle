import { Check } from 'lucide-react';
import { TRANSACTION_STAGES, type TransactionStage } from '../types';

export function StageStepper({ currentStage }: { currentStage: TransactionStage }) {
  const activeIdx = TRANSACTION_STAGES.indexOf(currentStage);

  return (
    <div className="w-full overflow-x-auto py-2">
      <div className="flex min-w-[540px] items-center justify-between">
        {TRANSACTION_STAGES.map((stage, idx) => {
          const isCompleted = idx < activeIdx || currentStage === 'Transaction Completed';
          const isCurrent = idx === activeIdx && currentStage !== 'Transaction Completed';

          return (
            <div key={stage} className="flex flex-1 items-center">
              <div className="flex flex-col items-center text-center">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                    isCompleted
                      ? 'bg-[#166534] text-white'
                      : isCurrent
                        ? 'bg-[#EAB308] text-slate-900 ring-4 ring-[#EAB308]/25'
                        : 'border border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
                </div>
                <span
                  className={`mt-1.5 max-w-[96px] text-[11px] font-medium leading-tight ${
                    isCompleted || isCurrent ? 'text-[#166534]' : 'text-slate-400'
                  }`}
                >
                  {stage}
                </span>
              </div>
              {idx < TRANSACTION_STAGES.length - 1 && (
                <div
                  className={`mx-1 h-0.5 flex-1 ${
                    idx < activeIdx ? 'bg-[#166534]' : 'bg-slate-200'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
