/**
 * 地理空间建模案例库 - 主交互逻辑
 */
(function () {
  const STEPS_STORAGE_KEY = "geospatial_completed_steps_v1";
  const NOTES_STORAGE_KEY = "geospatial_thinking_notes_v1";

  const state = {
    catalog: null,
    completedSteps: new Set(),
    thinkingNotes: {},
    moduleTabs: {},
    searchQuery: "",
    activeTool: "ALL",
  };

  let toastTimer = null;

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function loadLocalSets() {
    try {
      const steps = JSON.parse(localStorage.getItem(STEPS_STORAGE_KEY) || "[]");
      if (Array.isArray(steps)) state.completedSteps = new Set(steps);
      const notes = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || "{}");
      if (notes && typeof notes === "object") state.thinkingNotes = notes;
    } catch {
      state.completedSteps = new Set();
      state.thinkingNotes = {};
    }
  }

  function saveLocalSets() {
    try {
      localStorage.setItem(STEPS_STORAGE_KEY, JSON.stringify([...state.completedSteps]));
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(state.thinkingNotes));
    } catch {
      // ignore
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getFileBadgeText(type, lang) {
    if (type === "code") return (lang || "CODE").toUpperCase();
    if (type === "archive") return "ZIP";
    if (type === "docx") return "DOC";
    return type.toUpperCase();
  }

  function getPreviewLabel(type) {
    if (type === "code") return "看代码";
    if (type === "csv" || type === "xlsx") return "看数据";
    return "预览";
  }

  function updateSidebarMeta() {
    if (!state.catalog) return;
    const mods = state.catalog.modules || [];
    const expCount = mods.reduce((s, m) => s + (m.experiments || []).length, 0);
    document.getElementById("metaSummary").textContent = `${mods.length} 个建模方法 · ${expCount} 个实验案例`;
  }

  function updateActiveSidebarOnScroll() {
    const sections = Array.from(document.querySelectorAll(".module-section"));
    const navLinks = Array.from(document.querySelectorAll("#sidebarNav .nav-item"));
    if (!sections.length || !navLinks.length) return;

    let currentId = sections[0].id;
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;

    if (atBottom) {
      currentId = sections[sections.length - 1].id;
    } else {
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= 140) {
          currentId = sec.id;
        } else {
          break;
        }
      }
    }

    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === `#${currentId}`);
    });
  }

  let scrollSpyBound = false;
  function bindScrollSpy() {
    if (scrollSpyBound) return;
    scrollSpyBound = true;
    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(() => {
            updateActiveSidebarOnScroll();
            ticking = false;
          });
        }
      },
      { passive: true }
    );
  }

  function renderSidebar() {
    const nav = document.getElementById("sidebarNav");
    const mods = state.catalog.modules || [];
    nav.innerHTML = mods
      .map(
        (m, idx) => `
          <a class="nav-item ${idx === 0 ? "active" : ""}" href="#mod-${escapeHtml(m.id)}">
            <span>${escapeHtml(m.name)}</span>
            <span class="nav-item-count">${(m.experiments || []).length}</span>
          </a>`
      )
      .join("");

    nav.querySelectorAll(".nav-item").forEach((link) => {
      link.addEventListener("click", () => {
        nav.querySelectorAll(".nav-item").forEach((a) => a.classList.remove("active"));
        link.classList.add("active");
      });
    });
  }

  function matchesFilters(mod) {
    const q = state.searchQuery.trim().toLowerCase();
    const tool = state.activeTool;

    const filterLit = (lit) => {
      if (tool !== "ALL") return false;
      if (!q) return true;
      return (
        lit.title.toLowerCase().includes(q) ||
        (lit.tag && lit.tag.toLowerCase().includes(q)) ||
        mod.name.toLowerCase().includes(q)
      );
    };

    const filterExp = (exp) => {
      const toolOk =
        tool === "ALL" ||
        (exp.tools || []).some((t) => t.toLowerCase().includes(tool.toLowerCase()));
      if (!toolOk) return false;
      if (!q) return true;
      const fileMatch = (exp.files || []).some((f) => f.name.toLowerCase().includes(q));
      const toolMatch = (exp.tools || []).some((t) => t.toLowerCase().includes(q));
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.description.toLowerCase().includes(q) ||
        mod.name.toLowerCase().includes(q) ||
        fileMatch ||
        toolMatch
      );
    };

    const matchedLit = (mod.literature || []).filter(filterLit);
    const matchedExp = (mod.experiments || []).filter(filterExp);

    const visible = (!q && tool === "ALL") || matchedLit.length > 0 || matchedExp.length > 0;
    return { visible, matchedLit, matchedExp };
  }

  function renderExperimentCard(exp, mod) {
    const steps = exp.steps || [];
    const doneCount = steps.filter((_, idx) => state.completedSteps.has(`${exp.id}::${idx}`)).length;

    const stepsHtml = steps.length
      ? `<details class="exp-steps-box">
           <summary class="exp-steps-summary">
             <span>实验操作步骤清单</span>
             <span class="steps-progress" data-progress-for="${escapeHtml(exp.id)}">已完成 ${doneCount}/${steps.length}</span>
           </summary>
           <ul class="exp-steps-list">
             ${steps
               .map((s, idx) => {
                 const key = `${exp.id}::${idx}`;
                 const checked = state.completedSteps.has(key);
                 return `
                   <li>
                     <label class="step-check-label ${checked ? "done" : ""}">
                       <input type="checkbox" class="js-step-check" data-step-key="${escapeHtml(key)}" data-case-id="${escapeHtml(exp.id)}" data-total="${steps.length}" ${checked ? "checked" : ""} />
                       <span>${escapeHtml(s)}</span>
                     </label>
                   </li>`;
               })
               .join("")}
           </ul>
         </details>`
      : "";

    const filesHtml = (exp.files || [])
      .map((f) => {
        const dlUrl = PreviewModule.buildLibraryUrl(f.path, { download: "1" });
        const dlBtn = f.externalOnly
          ? `<span class="quiet-tag" title="该文件体积较大，请通过本地案例库或网盘获取">本地获取</span>`
          : `<a class="btn btn-download btn-sm" href="${dlUrl}" download>下载</a>`;
        return `
          <div class="exp-file-row">
            <div class="exp-file-info" title="${escapeHtml(f.name)}${f.note ? " · " + escapeHtml(f.note) : ""}">
              <span class="file-badge badge-${escapeHtml(f.type)}">${escapeHtml(getFileBadgeText(f.type, f.lang))}</span>
              <span class="exp-file-name">${escapeHtml(f.name)}</span>
            </div>
            <div class="exp-file-actions">
              <span class="file-size">${escapeHtml(f.size)}</span>
              <button type="button" class="btn btn-preview btn-sm js-preview"
                data-title="${escapeHtml(f.name)}"
                data-path="${escapeHtml(f.path)}"
                data-type="${escapeHtml(f.externalOnly ? "info" : f.type)}"
                data-lang="${escapeHtml(f.lang || "")}">
                ${f.externalOnly ? "说明" : getPreviewLabel(f.type)}
              </button>
              ${dlBtn}
            </div>
          </div>`;
      })
      .join("");

    const toolsHtml = (exp.tools || [])
      .map((t) => `<span class="tool-chip">${escapeHtml(t)}</span>`)
      .join("");

    return `
      <article class="exp-card" data-case-id="${escapeHtml(exp.id)}">
        <div>
          <div class="exp-card-top">
            <h4 class="exp-title">${escapeHtml(exp.title)}</h4>
            <div class="exp-tools-inline">${toolsHtml}</div>
          </div>
          <p class="exp-desc">${escapeHtml(exp.description)}</p>
          ${stepsHtml}
          <div class="exp-files">${filesHtml}</div>
        </div>
        <div class="exp-card-footer">
          ${
            exp.labId
              ? `<button type="button" class="exp-lab-link js-open-lab" data-lab-id="${escapeHtml(exp.labId)}" data-lab-title="${escapeHtml(exp.labTitle || exp.title)}">
                   启动软件模拟交互 →
                 </button>`
              : `<span class="file-size">含 ${(exp.files || []).length} 个资源文件</span>`
          }
          <span class="file-size">${exp.labId ? `含 ${(exp.files || []).length} 个文件` : ""}</span>
        </div>
      </article>`;
  }

  function renderThinkingSection(items, kind, modId) {
    if (!items || !items.length) {
      return `<div class="empty-lit">暂无内容。</div>`;
    }
    const labelPrefix = kind === "pre" ? "课前 Q" : kind === "post" ? "课后 Q" : "迁移 ";
    const cardClass = kind === "pre" ? "pre-card" : kind === "post" ? "post-card" : "transfer-card";
    const placeholderText =
      kind === "pre" ? "预习思考" : kind === "post" ? "课后总结" : "迁移实验方案与思考";
    return `<div class="thinking-grid">
      ${items
        .map((item, idx) => {
          const noteKey = `${modId}::${kind}::${idx}`;
          const savedNote = state.thinkingNotes[noteKey] || "";
          return `
            <div class="thinking-card ${cardClass}">
              <p class="thinking-q">
                <span class="thinking-q-num">${labelPrefix}${idx + 1}</span>
                ${escapeHtml(item.q)}
              </p>
              <details class="thinking-hint">
                <summary>查看参考思路 ▾</summary>
                <p>${escapeHtml(item.hint)}</p>
              </details>
              <textarea
                class="thinking-note js-thinking-note"
                data-note-key="${escapeHtml(noteKey)}"
                placeholder="在此记录你的${placeholderText}（自动保存）..."
              >${escapeHtml(savedNote)}</textarea>
            </div>`;
        })
        .join("")}
    </div>`;
  }

  function renderModules() {
    const container = document.getElementById("modulesContainer");
    let mods = (state.catalog.modules || []).map((m) => ({
      mod: m,
      filtered: matchesFilters(m),
    }));

    mods = mods.filter((item) => item.filtered.visible);

    if (mods.length === 0) {
      container.innerHTML = `<div class="empty-state">未找到匹配的内容，请尝试更换搜索词或筛选条件。</div>`;
      return;
    }

    container.innerHTML = mods
      .map(({ mod, filtered }) => {
        const { matchedLit, matchedExp } = filtered;
        const activeTab = state.moduleTabs[mod.id] || (state.activeTool !== "ALL" ? "cases" : "all");
        const preList = mod.preThinking || [];
        const postList = mod.postThinking || [];
        const transferList = mod.transferExperiments || [];

        const litHtml =
          matchedLit.length > 0
            ? `<ul class="literature-list">
                ${matchedLit
                  .map((lit) => {
                    const dlUrl = PreviewModule.buildLibraryUrl(lit.path, { download: "1" });
                    const dlBtn = lit.externalOnly
                      ? `<span class="quiet-tag" title="该文件体积较大，请通过本地案例库或网盘获取">本地获取</span>`
                      : `<a class="btn btn-download btn-sm" href="${dlUrl}" download>下载</a>`;
                    return `
                      <li class="lit-item">
                        <div class="lit-main" title="${escapeHtml(lit.title)}">
                          <span class="file-badge badge-${escapeHtml(lit.type)}">${escapeHtml(getFileBadgeText(lit.type))}</span>
                          <span class="lit-title">${escapeHtml(lit.title)}</span>
                        </div>
                        <div class="lit-meta">
                          ${lit.tag ? `<span class="quiet-tag">${escapeHtml(lit.tag)}</span>` : ""}
                          <span class="file-size">${escapeHtml(lit.size)}</span>
                          <button type="button" class="btn btn-preview btn-sm js-preview"
                            data-title="${escapeHtml(lit.title)}"
                            data-path="${escapeHtml(lit.path)}"
                            data-type="${escapeHtml(lit.externalOnly ? "info" : lit.type)}">${lit.externalOnly ? "说明" : "预览"}</button>
                          ${dlBtn}
                        </div>
                      </li>`;
                  })
                  .join("")}
              </ul>`
            : `<div class="empty-lit">本模块暂未收录文献。</div>`;

        const expHtml =
          matchedExp.length > 0
            ? `<div class="experiment-grid">${matchedExp.map((e) => renderExperimentCard(e, mod)).join("")}</div>`
            : `<div class="empty-lit">当前筛选条件下暂无匹配的案例。</div>`;

        const showPre = (activeTab === "all" || activeTab === "pre") && state.activeTool === "ALL";
        const showCases = activeTab === "all" || activeTab === "cases";
        const showPost = (activeTab === "all" || activeTab === "post") && state.activeTool === "ALL";
        const showTransfer = (activeTab === "all" || activeTab === "transfer") && state.activeTool === "ALL";
        const showLit = (activeTab === "all" || activeTab === "lit") && state.activeTool === "ALL";

        return `
          <section class="module-section" id="mod-${escapeHtml(mod.id)}">
            <div class="module-head">
              <div class="module-title-block">
                <h2>${escapeHtml(mod.name)}<span class="module-en">${escapeHtml(mod.enName)}</span></h2>
                <p class="module-summary">${escapeHtml(mod.summary)}</p>
                ${
                  mod.externalDemo
                    ? `<a class="module-demo-link" href="${escapeHtml(mod.externalDemo.url)}" target="_blank" rel="noopener noreferrer">
                         <span>在线拓展演示：${escapeHtml(mod.externalDemo.label)}</span>
                         <span aria-hidden="true">↗</span>
                       </a>`
                    : ""
                }
              </div>
              <div class="module-section-tabs" data-mod-id="${escapeHtml(mod.id)}">
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "all" ? "active" : ""}" data-tab="all">全部</button>
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "pre" ? "active" : ""}" data-tab="pre">课前思考</button>
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "cases" ? "active" : ""}" data-tab="cases">案例库 (${matchedExp.length})</button>
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "post" ? "active" : ""}" data-tab="post">课后思考</button>
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "transfer" ? "active" : ""}" data-tab="transfer">迁移实验 (${transferList.length})</button>
                <button type="button" class="mod-tab-btn js-mod-tab ${activeTab === "lit" ? "active" : ""}" data-tab="lit">文献集 (${matchedLit.length})</button>
              </div>
            </div>

            ${
              showPre
                ? `<div class="sub-block">
                    <div class="sub-heading">
                      <h3>课前思考 <span class="sub-count">(${preList.length})</span></h3>
                    </div>
                    ${renderThinkingSection(preList, "pre", mod.id)}
                  </div>`
                : ""
            }

            ${
              showCases
                ? `<div class="sub-block">
                    <div class="sub-heading">
                      <h3>案例库 <span class="sub-count">(${matchedExp.length})</span></h3>
                    </div>
                    ${expHtml}
                  </div>`
                : ""
            }

            ${
              showPost
                ? `<div class="sub-block">
                    <div class="sub-heading">
                      <h3>课后思考 <span class="sub-count">(${postList.length})</span></h3>
                    </div>
                    ${renderThinkingSection(postList, "post", mod.id)}
                  </div>`
                : ""
            }

            ${
              showTransfer
                ? `<div class="sub-block">
                    <div class="sub-heading">
                      <h3>迁移实验 <span class="sub-count">(${transferList.length})</span></h3>
                    </div>
                    ${renderThinkingSection(transferList, "transfer", mod.id)}
                  </div>`
                : ""
            }

            ${
              showLit
                ? `<div class="sub-block">
                    <div class="sub-heading">
                      <h3>文献集 <span class="sub-count">(${matchedLit.length})</span></h3>
                    </div>
                    ${litHtml}
                  </div>`
                : ""
            }
          </section>`;
      })
      .join("");
  }

  function openLabModal(modId, title) {
    const modal = document.getElementById("labModal");
    const dialog = document.getElementById("labDialog");
    const fsBtn = document.getElementById("toggleLabFullscreenBtn");
    dialog.classList.remove("is-fullscreen");
    if (fsBtn) fsBtn.textContent = "全屏";
    document.getElementById("labModalTitle").textContent = title;
    const body = document.getElementById("labModalBody");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    InteractiveLabs.mountLab(modId, body);
  }

  function closeLabModal() {
    const modal = document.getElementById("labModal");
    modal.hidden = true;
    document.getElementById("labModalBody").innerHTML = "";
    document.body.style.overflow = "";
  }

  function bindGlobalEvents() {
    document.getElementById("modulesContainer").addEventListener("click", (e) => {
      const previewBtn = e.target.closest(".js-preview");
      if (previewBtn) {
        PreviewModule.openPreview({
          title: previewBtn.getAttribute("data-title"),
          path: previewBtn.getAttribute("data-path"),
          type: previewBtn.getAttribute("data-type"),
          lang: previewBtn.getAttribute("data-lang"),
        });
        return;
      }

      const labBtn = e.target.closest(".js-open-lab");
      if (labBtn) {
        openLabModal(labBtn.getAttribute("data-lab-id"), labBtn.getAttribute("data-lab-title"));
        return;
      }

      const tabBtn = e.target.closest(".js-mod-tab");
      if (tabBtn) {
        const modId = tabBtn.closest(".module-section-tabs").getAttribute("data-mod-id");
        state.moduleTabs[modId] = tabBtn.getAttribute("data-tab");
        renderModules();
      }
    });

    // 思考笔记自动保存
    document.getElementById("modulesContainer").addEventListener("input", (e) => {
      const noteEl = e.target.closest(".js-thinking-note");
      if (!noteEl) return;
      state.thinkingNotes[noteEl.getAttribute("data-note-key")] = noteEl.value;
      saveLocalSets();
    });

    // 实验步骤勾选交互
    document.getElementById("modulesContainer").addEventListener("change", (e) => {
      const cb = e.target.closest(".js-step-check");
      if (!cb) return;
      const key = cb.getAttribute("data-step-key");
      const caseId = cb.getAttribute("data-case-id");
      const total = Number(cb.getAttribute("data-total") || 0);

      if (cb.checked) state.completedSteps.add(key);
      else state.completedSteps.delete(key);
      saveLocalSets();

      cb.closest(".step-check-label").classList.toggle("done", cb.checked);
      let done = 0;
      for (let i = 0; i < total; i++) {
        if (state.completedSteps.has(`${caseId}::${i}`)) done++;
      }
      const prog = document.querySelector(`[data-progress-for="${caseId}"]`);
      if (prog) prog.textContent = `已完成 ${done}/${total}`;
    });

    // 实验室弹窗关闭与全屏切换
    const labModal = document.getElementById("labModal");
    const labDialog = document.getElementById("labDialog");
    const labFsBtn = document.getElementById("toggleLabFullscreenBtn");
    if (labFsBtn) {
      labFsBtn.addEventListener("click", () => {
        const isFull = labDialog.classList.toggle("is-fullscreen");
        labFsBtn.textContent = isFull ? "退出全屏" : "全屏";
      });
    }
    document.getElementById("closeLabBtn").addEventListener("click", closeLabModal);
    labModal.addEventListener("click", (e) => {
      if (e.target === labModal) closeLabModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !labModal.hidden) closeLabModal();
    });

    // 搜索与工具筛选
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderModules();
    });

    document.getElementById("toolFilterGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".tool-filter-item");
      if (!btn) return;
      document.querySelectorAll(".tool-filter-item").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.activeTool = btn.getAttribute("data-tool");
      renderModules();
    });
  }

  async function init() {
    loadLocalSets();
    PreviewModule.initPreviewEvents();
    bindGlobalEvents();

    try {
      const resp = await fetch("data/catalog.json", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.catalog = await resp.json();
    } catch (err) {
      document.getElementById("modulesContainer").innerHTML = `
        <div class="empty-state">加载案例索引失败（${escapeHtml(err.message)}），请运行根目录下的「启动网站.bat」。</div>`;
      return;
    }

    document.title = state.catalog.siteTitle;
    document.getElementById("siteTitle").textContent = state.catalog.siteTitle;
    document.getElementById("siteSubtitle").textContent = state.catalog.siteSubtitle;
    const isStatic = Boolean(window.STATIC_SITE_CONFIG && window.STATIC_SITE_CONFIG.staticMode);
    document.getElementById("storageStatus").innerHTML = isStatic
      ? `<span class="status-dot"></span>纯静态版 · 无需后端`
      : `<span class="status-dot"></span>本地案例服务已就绪`;

    updateSidebarMeta();
    renderSidebar();
    renderModules();
    bindScrollSpy();
    updateActiveSidebarOnScroll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
