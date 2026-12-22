import React from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Home,
  Settings,
} from 'lucide-react';
import { NavTab } from '../types/lockd';

interface FloatingDockProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
}

const ITEMS: { id: NavTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'planner', label: 'Planner', Icon: CalendarClock },
  { id: 'insights', label: 'Insights', Icon: Activity },
  { id: 'chapters', label: 'Chapters', Icon: BookOpen },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const FloatingDock: React.FC<FloatingDockProps> = ({ activeTab, onSelect }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="pointer-events-none fixed bottom-[clamp(26px,4.2vh,44px)] left-0 right-0 z-40 flex justify-center px-4"
    >
      <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 rounded-full border border-[#E2E8F0]/20 bg-[#0A0B0F]/88 px-2 py-1.5 sm:px-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.9),0_0_24px_rgba(223,201,166,0.08)] backdrop-blur-2xl">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect(id)}
              className={`group relative flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-4 py-2 text-[11.5px] sm:text-[12px] font-normal tracking-wide transition-colors duration-200 ${
                active
                  ? 'text-[#F7F7FA]'
                  : 'text-[#8C919B] hover:text-[#F7F7FA]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="celestial-dock-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-full border border-white/[0.15] bg-white/[0.06] shadow-[0_0_20px_rgba(223,201,166,0.12)]"
                />
              )}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 transition-colors ${
                  active ? 'text-[#DFC9A6]' : 'text-[#737882] group-hover:text-[#D1D5DB]'
                }`}
              />
              <span className="relative z-10">{label}</span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
};
