import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { OpticalStarNode } from './OpticalStarNode';

interface StartupSplashProps {
  onComplete: () => void;
  reduceMotion?: boolean;
}

export const StartupSplash: React.FC<StartupSplashProps> = ({
  onComplete,
  reduceMotion = false,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, reduceMotion ? 900 : 2300);
    return () => window.clearTimeout(timer);
  }, [onComplete, reduceMotion]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.2 : 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-transparent"
    >
      <motion.div
        initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduceMotion ? 0.2 : 1.1, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <OpticalStarNode size={28} variant="bright" className="mb-4" />
        <h1 className="wordmark text-[74px] leading-none tracking-[-0.03em] text-[#F7F7FA] drop-shadow-[0_12px_42px_rgba(0,0,0,0.95)]">
          lockd.
        </h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0.2 : 0.85, delay: reduceMotion ? 0.15 : 0.85 }}
          className="mt-4 text-[11.5px] font-light uppercase tracking-[0.28em] text-[#DFC9A6]/85"
        >
          Become who you promised.
        </motion.p>
      </motion.div>
    </motion.div>
  );
};
