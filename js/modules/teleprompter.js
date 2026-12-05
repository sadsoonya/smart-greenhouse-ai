// =========================================================================
// 7. PITCH TELEPROMPTER COPY (SECTION 5)
// =========================================================================
document.getElementById('btnCopyTeleprompter').addEventListener('click', () => {
  const txt = document.getElementById('teleprompterText').textContent.trim();
  copySafe(txt, 'Формулировка для защиты скопирована');
  const lbl = document.getElementById('teleprompterCopyText');
  lbl.textContent = 'Скопировано';
  setTimeout(() => { lbl.textContent = 'Скопировать речь'; }, 1800);
});
