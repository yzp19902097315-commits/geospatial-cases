/**
 * 在线交互实验室与桌面软件模拟器统一注册入口
 */
(function (global) {
  function mountLab(labId, container) {
    container.innerHTML = "";
    const registry = Object.assign(
      {},
      global.LabsPart1 || {},
      global.LabsPart2 || {},
      global.SimDesktopGIS || {},
      global.SimDesktopIDE || {}
    );
    const runner = registry[labId];
    if (typeof runner === "function") {
      runner(container);
    } else {
      container.innerHTML = `<div class="empty-state">未找到对应的交互实验模块（${labId}）。</div>`;
    }
  }

  global.InteractiveLabs = { mountLab };
})(window);
