import { CoinStore } from './CoinStore';
import { StageStore } from './StageStore';
import { UpgradeStore } from './UpgradeStore';

// 全リセット。ステージクリア状況・コイン所持・アップグレードの購入状況をすべて削除し、初期状態にする
export function resetAll(): void {
  CoinStore.clear();
  StageStore.clear();
  UpgradeStore.clear();
}

// デバッグコインフォーム (開発環境限定)。
// 'C' キーで現れ/消える。入力した任意の数のコインを保持量に加算する。
export function initDebugCoinForm(): void {
  if (!import.meta.env.DEV) {
    return;
  }
  if (document.getElementById('debug-coin-form')) {
    return;
  }

  const panel = document.createElement('div');
  panel.id = 'debug-coin-form';
  panel.style.cssText = [
    'position: fixed',
    'top: 10px',
    'left: 10px',
    'z-index: 1000',
    'background: #111122',
    'color: #ffffff',
    'font-family: monospace',
    'font-size: 14px',
    'padding: 10px',
    'display: none',
  ].join(';');

  const form = document.createElement('form');
  const label = document.createElement('label');
  label.textContent = '追加するコイン数:';
  label.style.cssText = 'display: block; margin-bottom: 4px;';

  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.step = '1';
  input.placeholder = '0';
  input.value = '0';
  input.style.cssText = 'width: 100px; padding: 2px;';

  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.textContent = '追加';
  addBtn.style.cssText = 'padding: 2px 8px; margin-left: 6px;';

  const current = document.createElement('div');
  current.textContent = `Coins: ${CoinStore.load()}`;
  current.style.cssText = 'margin-top: 6px;';

  form.appendChild(label);
  form.appendChild(input);
  form.appendChild(addBtn);
  form.appendChild(current);
  panel.appendChild(form);

  const refresh = (): void => {
    current.textContent = `Coins: ${CoinStore.load()}`;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = parseInt(input.value, 10);
    if (!Number.isInteger(value) || value <= 0) {
      return;
    }
    CoinStore.save(CoinStore.load() + value);
    input.value = '0';
    refresh();
  });

  const toggle = (): void => {
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    if (panel.style.display === 'block') {
      refresh();
      input.focus();
    }
  };

  document.body.appendChild(panel);
  window.addEventListener('keydown', (e) => {
    // フォーム内の入力中に 'C' を打ったときの誤 toggle を防ぐ
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
      return;
    }
    if (e.key === 'c' || e.key === 'C') {
      toggle();
    }
  });
}
