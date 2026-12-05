// =========================================================================
// 2. THEME SWITCHER, SCROLL LASER, 3D CARD TILT & TOAST UTILITIES
// =========================================================================
const btnThemeSwitch = document.getElementById('btnThemeSwitch');
const themeSwitchText = document.getElementById('themeSwitchText');
btnThemeSwitch.addEventListener('click', () => {
  const root = document.documentElement;
  const isObsidian = root.getAttribute('data-theme') !== 'pearl';
  root.setAttribute('data-theme', isObsidian ? 'pearl' : 'obsidian');
  themeSwitchText.textContent = isObsidian ? 'Crystal Pearl' : 'Obsidian Tiffany';
  window.triggerPrismShockwave();
});

const laserBar = document.getElementById('laserProgress');
window.addEventListener('scroll', () => {
  const st = window.scrollY;
  const sh = document.documentElement.scrollHeight - window.innerHeight;
  laserBar.style.width = (sh > 0 ? (st / sh) * 100 : 0) + '%';
}, { passive: true });

document.querySelectorAll('.tilt-card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--mx', x + 'px');
    card.style.setProperty('--my', y + 'px');
    const rotY = ((x / rect.width) - 0.5) * 5.5;
    const rotX = ((y / rect.height) - 0.5) * -5.5;
    card.style.transform = `perspective(950px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`;
  });
  card.addEventListener('pointerleave', () => {
    card.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  });
});

const obs = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.1 });
document.querySelectorAll('.reveal').forEach((el) => obs.observe(el));

const toastBanner = document.getElementById('toastBanner');
function showToast(msg) {
  toastBanner.textContent = msg;
  toastBanner.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastBanner.classList.remove('show'), 2400);
}

function copySafe(text, toastMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(toastMsg);
  } catch (_) {
    showToast('Не удалось выполнить копирование');
  }
  document.body.removeChild(ta);
}
