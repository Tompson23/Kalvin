/** Execută o recomandare a lui Kalvin folosind funcțiile existente ale aplicației */
import { actions, getState } from '../store';
import { addDays, todayKey } from '../date';
import { nav } from '../ui';
import { Recommendation } from './engine';
import { kalvinPanel, react } from './state';

export function runRecommendation(r: Recommendation) {
  const s = getState();
  const task = r.taskId ? s.tasks.find((t) => t.id === r.taskId) : undefined;
  switch (r.kind) {
    case 'start-timer':
      if (task) {
        if (task.repeat === 'none' && task.date && (task.endDate || task.date) < todayKey()) actions.moveTask(task.id, todayKey());
        actions.startTimer(task.id);
        nav.toast(`Cronometru pornit: ${task.title} ▶`);
        kalvinPanel.close();
      }
      break;
    case 'open-task':
      if (task) {
        kalvinPanel.close();
        nav.open({ kind: 'task', task, isNew: false });
      }
      break;
    case 'move-today':
      if (task) {
        actions.moveTask(task.id, todayKey());
        nav.toast('Mutat pe azi');
      }
      break;
    case 'move-tomorrow':
      if (task) {
        actions.moveTask(task.id, addDays(todayKey(), 1));
        nav.toast('Reprogramat pe mâine');
      }
      break;
    case 'open-goal':
      if (r.goalId) {
        kalvinPanel.close();
        nav.tab('goals');
        nav.push({ name: 'goal', id: r.goalId });
      }
      break;
    case 'take-break': {
      const m = r.minutes || 15;
      actions.updateSettings({ breakUntil: Date.now() + m * 60000 });
      react('sleeping', 1500, 'break-start');
      nav.toast(`Pauză ${m} minute ☕`);
      break;
    }
    case 'end-break':
      actions.updateSettings({ breakUntil: null });
      nav.toast('Bine ai revenit!');
      break;
    case 'open-today':
      kalvinPanel.close();
      nav.tab('today');
      break;
    case 'add-task':
      kalvinPanel.close();
      nav.tab('today');
      window.setTimeout(() => (document.querySelector('.quick-add input') as HTMLInputElement | null)?.focus(), 200);
      break;
  }
}
