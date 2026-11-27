(() => {
  const style = document.createElement("style");
  style.textContent = WWCalcUI.CSS;
  document.head.append(style);
  WWCalcUI.mount(document.getElementById("app")).focus();
})();
