import React from 'react';
import { Home, BookOpen, FileText, Bookmark, Award, User } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface BottomNavProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentView, onNavigate }) => {
  const { t, language } = useLanguage();

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isAdminItem?: boolean;
  }> = [
    { id: 'home', label: t('home'), icon: Home },
    { id: 'exams', label: language === 'hi' ? 'परीक्षा' : 'Exams', icon: BookOpen },
    { id: 'papers', label: language === 'hi' ? 'पेपर' : 'Papers', icon: FileText },
    { id: 'bookmarks', label: t('bookmarksNav'), icon: Bookmark },
    { id: 'history', label: language === 'hi' ? 'स्कोर' : 'Scores', icon: Award },
    {
      id: 'profile',
      label: language === 'hi' ? 'प्रोफ़ाइल' : 'Profile',
      icon: User,
    },
  ];

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-tm-bg/95 backdrop-blur-lg border-t border-tm-border pb-safe">
      <div className="grid grid-cols-6 items-center h-16 max-w-lg mx-auto px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[48px] transition-all ${
                isActive
                  ? item.isAdminItem
                    ? 'text-red-600 dark:text-red-400 font-bold'
                    : 'text-tm-accent font-bold'
                  : 'text-tm-text-muted hover:text-tm-text-soft font-medium'
              }`}
            >
              <div className={`p-1 rounded-lg ${isActive ? 'bg-tm-surface-alt' : ''}`}>
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${isActive && !item.isAdminItem ? 'text-tm-accent' : ''}`} />
              </div>
              <span className="text-[10px] sm:text-[11px] leading-none mt-1 tracking-tight truncate max-w-[58px] whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
