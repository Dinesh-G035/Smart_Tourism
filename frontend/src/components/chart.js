import { BarController, BarElement, CategoryScale, Chart, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement, Tooltip);
Chart.defaults.font.family = 'system-ui, sans-serif'; // ready before the web font, so labels are measured correctly
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false;
else Chart.defaults.animation.duration = 500;

export const css = (name, a = 1) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${name}`)} / ${a})`;
export const axes = (extra = {}) => ({
  maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
  plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0f172a', padding: 10, cornerRadius: 10 } },
  scales: {
    x: { grid: { display: false }, border: { display: false }, ticks: { color: css('slate-500'), maxRotation: 0, autoSkipPadding: 18 } },
    y: { beginAtZero: true, border: { display: false }, grid: { color: css('slate-200') }, ticks: { color: css('slate-500'), maxTicksLimit: 5, callback: (v) => Number(v).toLocaleString('en-IN') } },
  }, ...extra,
});
