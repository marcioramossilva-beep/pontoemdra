import React from "react";
import { PlusCircle, Users, LayoutDashboard, Sparkles, Settings, Clock, FileText } from "lucide-react";

export type TabType = "registrar" | "equipe" | "turnos" | "painel" | "relatorios" | "perguntar" | "config";

interface TabsNavProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  alertaCount: number;
}

export const TabsNav: React.FC<TabsNavProps> = ({ activeTab, onChangeTab, alertaCount }) => {
  const tabs = [
    {
      id: "registrar" as TabType,
      label: "Registrar",
      icon: PlusCircle,
    },
    {
      id: "equipe" as TabType,
      label: "Equipe",
      icon: Users,
    },
    {
      id: "turnos" as TabType,
      label: "Turnos",
      icon: Clock,
    },
    {
      id: "painel" as TabType,
      label: "Painel",
      icon: LayoutDashboard,
      badge: alertaCount > 0 ? alertaCount : null,
    },
    {
      id: "relatorios" as TabType,
      label: "Relatórios",
      icon: FileText,
    },
    {
      id: "perguntar" as TabType,
      label: "Perguntar",
      icon: Sparkles,
    },
    {
      id: "config" as TabType,
      label: "Config.",
      icon: Settings,
    },
  ];

  return (
    <nav
      id="bottom-tabs-nav"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#ffffff]/95 dark:bg-[#1e221b]/95 backdrop-blur-md border-t border-[#e2e6dd] dark:border-[#333a2d] pb-[env(safe-area-inset-bottom,0px)] shadow-lg no-print transition-colors"
      role="navigation"
      aria-label="Navegação principal"
    >
      <div className="max-w-[640px] lg:max-w-none lg:px-10 mx-auto px-1 sm:px-2 flex items-center justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`nav-tab-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              className={`relative flex flex-col items-center justify-center flex-1 min-w-[48px] py-1.5 sm:py-2 px-0.5 rounded-xl transition-all duration-150 min-h-[50px] sm:min-h-[52px] active:scale-95 cursor-pointer select-none ${
                isActive
                  ? "text-[#3d5028] dark:text-[#88b056] font-bold"
                  : "text-[#646d5f] dark:text-[#9aa494] hover:text-[#242921] dark:hover:text-[#eaece8]"
              }`}
              aria-current={isActive ? "page" : undefined}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${isActive ? "scale-110" : ""}`} />
                {tab.badge !== null && tab.badge !== undefined && (
                  <span
                    id="nav-badge-alertas"
                    className="absolute -top-1.5 -right-2.5 px-1.5 py-0.2 bg-[#b84a28] text-white text-[10px] font-mono font-bold rounded-full min-w-[16px] text-center shadow-xs animate-pulse"
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] mt-1 leading-none tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
              {isActive && (
                <span className="absolute bottom-0.5 sm:bottom-1 w-4 h-0.5 bg-[#3d5028] dark:bg-[#88b056] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
