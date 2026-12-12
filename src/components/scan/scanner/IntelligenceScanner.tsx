"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import type { ApiResult, ReceiptDraft } from "@/lib/intel/schema";
import { ScannerDropzone } from "./ScannerDropzone";
import { ScannerFlow } from "./ScannerFlow";

interface Props {
  readonly extract: (file: File, signal: AbortSignal) => Promise<ApiResult<{ draft: ReceiptDraft }>>;
  readonly onSample: () => void;
}

/** ConsumerShield's scanner: the idle receipt stack becomes the scan sheet when a real file arrives. */
export function IntelligenceScanner({ extract, onSample }: Props) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div className="relative">
          <AnimatePresence mode="popLayout">
            {file ? (
              <motion.div key="flow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                <ScannerFlow file={file} extract={extract} onReset={() => setFile(null)} />
              </motion.div>
            ) : (
              <motion.div key="drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <ScannerDropzone onFile={setFile} onSample={onSample} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}
