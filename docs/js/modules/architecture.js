// =========================================================================
// MODULE: ARCHITECTURE PIPELINE DRAWER (SECTION 2)
// =========================================================================

document.querySelectorAll('.arch-node').forEach((node) => {
  node.addEventListener('click', () => {
    document.querySelectorAll('.arch-node').forEach((n) => n.classList.remove('active'));
    node.classList.add('active');
    const item = ARCH_DETAILS[parseInt(node.dataset.idx, 10)];
    document.getElementById('drawerMod').textContent = item.mod;
    document.getElementById('drawerTitle').textContent = item.title;
    document.getElementById('drawerDesc').textContent = item.desc;
    document.getElementById('drawerFormula').textContent = item.formula;
  });
});
