import React from 'react';

const StatCard = ({ title, value, subtitle, icon: Icon, color = 'emerald' }) => {
  const colorMap = {
    emerald: {
      bg: 'bg-emerald-50',
      icon: 'text-emerald-600',
      border: 'border-emerald-100',
    },
    indigo: {
      bg: 'bg-indigo-50',
      icon: 'text-indigo-600',
      border: 'border-indigo-100',
    },
    amber: {
      bg: 'bg-amber-50',
      icon: 'text-amber-600',
      border: 'border-amber-100',
    },
    rose: {
      bg: 'bg-rose-50',
      icon: 'text-rose-600',
      border: 'border-rose-100',
    },
    cyan: {
      bg: 'bg-cyan-50',
      icon: 'text-cyan-600',
      border: 'border-cyan-100',
    },
  };

  const scheme = colorMap[color] || colorMap.emerald;

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {value}
          </h3>
          {subtitle && (
            <p className="text-xs font-medium text-slate-400 mt-1">{subtitle}</p>
          )}
        </div>
        <div className={`p-3.5 rounded-2xl ${scheme.bg} ${scheme.border} border`}>
          <Icon className={`w-6 h-6 ${scheme.icon}`} />
        </div>
      </div>
    </div>
  );
};

export default StatCard;
