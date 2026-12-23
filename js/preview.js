/**
 * 全格式在线预览模块：
 * 支持 PDF / 代码(.m/.R/.txt) / CSV / DOCX / XLSX / ZIP / TAR.GZ / 工程与二进制文件详情预览
 */
(function (global) {
  const modal = () => document.getElementById("previewModal");
  const dialogEl = () => document.getElementById("previewDialog");
  const titleEl = () => document.getElementById("previewTitle");
  const badgeEl = () => document.getElementById("previewBadge");
  const bodyEl = () => document.getElementById("previewBody");
  const openRawEl = () => document.getElementById("previewOpenRaw");
  const downloadEl = () => document.getElementById("previewDownloadBtn");
  const fullscreenBtn = () => document.getElementById("toggleFullscreenBtn");

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightCode(rawText, lang) {
    const escaped = escapeHtml(rawText);
    const lines = escaped.split(/\r?\n/);
    const keywords =
      lang === "matlab"
        ? /\b(function|end|for|while|if|else|elseif|return|break|continue|switch|case|zeros|ones|length|size|find|unique|sqrt|sum|mean|max|min)\b/g
        : lang === "r"
        ? /\b(library|install\.packages|data|function|if|else|for|in|return|TRUE|FALSE|NULL|NA|summary|lm|c)\b/g
        : null;
    const commentChar = lang === "matlab" ? "%" : lang === "r" ? "#" : null;

    return lines
      .map((line) => {
        let codePart = line;
        let commentPart = "";
        if (commentChar) {
          const idx = line.indexOf(commentChar);
          if (idx !== -1) {
            codePart = line.slice(0, idx);
            commentPart = `<span class="tok-comment">${line.slice(idx)}</span>`;
          }
        }
        if (keywords) {
          codePart = codePart
            .replace(/(".*?"|'.*?')/g, '<span class="tok-string">$1</span>')
            .replace(keywords, '<span class="tok-keyword">$1</span>')
            .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-number">$1</span>');
        }
        return codePart + commentPart;
      })
      .join("\n");
  }

  function parseCsv(text) {
    const rows = [];
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (const line of lines) {
      const cols = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (ch === "," && !inQuotes) { cols.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      cols.push(cur.trim());
      rows.push(cols);
    }
    return rows;
  }

  function buildLibraryUrl(relPath, params = {}) {
    const encodedPath = relPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    if (global.STATIC_SITE_CONFIG && global.STATIC_SITE_CONFIG.staticMode) {
      return `./library/${encodedPath}`;
    }
    const qs = new URLSearchParams(params).toString();
    return `/library/${encodedPath}${qs ? "?" + qs : ""}`;
  }

  let staticManifestPromise = null;
  function getStaticManifest() {
    if (!staticManifestPromise) {
      staticManifestPromise = fetch("./previews/manifest.json", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}));
    }
    return staticManifestPromise;
  }

  function renderTableHtml(rows, summaryText) {
    if (!rows || rows.length === 0) {
      return `<div class="empty-state" style="margin:24px;">该表格暂无可展示的数据行。</div>`;
    }
    const header = rows[0];
    const dataRows = rows.slice(1);
    const thead = `<thead><tr>${header.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>`;
    const tbody = `<tbody>${dataRows
      .map((r) => `<tr>${header.map((_, i) => `<td>${escapeHtml(r[i] ?? "")}</td>`).join("")}</tr>`)
      .join("")}</tbody>`;
    return `
      <div class="table-preview-wrap">
        <div class="preview-meta-bar">${escapeHtml(summaryText)}</div>
        <table class="data-table">${thead}${tbody}</table>
      </div>`;
  }

  function renderStructuredPreview(data) {
    if (data.kind === "docx") {
      const html = (data.blocks || [])
        .map((blk) => {
          if (blk.type === "heading") return `<h4>${escapeHtml(blk.text)}</h4>`;
          if (blk.type === "p") return `<p>${escapeHtml(blk.text)}</p>`;
          if (blk.type === "table") {
            const rowsHtml = blk.rows
              .map((r, rIdx) => `<tr>${r.map((c) => (rIdx === 0 ? `<th>${escapeHtml(c)}</th>` : `<td>${escapeHtml(c)}</td>`)).join("")}</tr>`)
              .join("");
            return `<table class="data-table" style="margin:12px 0;">${rowsHtml}</table>`;
          }
          return "";
        })
        .join("");
      return `<div class="docx-viewer">${html || "<p>文档内容为空。</p>"}</div>`;
    }

    if (data.kind === "xlsx") {
      return renderTableHtml(
        data.rows,
        `共 ${data.sheetCount || 1} 个工作表，当前展示首表前 ${Math.max(0, (data.rows || []).length - 1)} 条记录（总计 ${Math.max(0, (data.totalRows || 1) - 1)} 行）`
      );
    }

    if (data.kind === "archive") {
      const rows = [["包内文件路径", "类型", "原始大小"]];
      (data.entries || []).forEach((ent) => {
        rows.push([ent.name, ent.isDir ? "文件夹" : "文件", ent.isDir ? "-" : ent.size]);
      });
      return renderTableHtml(
        rows,
        `压缩包共包含 ${data.totalEntries} 个条目（当前展示前 ${(data.entries || []).length} 项）`
      );
    }

    // info 模式（.doc / .rar / .mxd / .sav / .exe）
    const sibRows = (data.siblings || [])
      .map((s) => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.size)}</td></tr>`)
      .join("");
    return `
      <div class="info-preview-box">
        <h4>${escapeHtml(data.name)}（${escapeHtml(data.ext)} · ${escapeHtml(data.size)}）</h4>
        <p class="info-hint">${escapeHtml(data.hint)}</p>
        ${
          sibRows
            ? `<div class="preview-meta-bar">同级实验目录资源清单：</div>
               <table class="data-table"><thead><tr><th>文件名 / 子目录</th><th>大小 / 说明</th></tr></thead><tbody>${sibRows}</tbody></table>`
            : ""
        }
      </div>`;
  }

  async function openPreview({ title, path, type, lang }) {
    const rawUrl = buildLibraryUrl(path);
    const dlUrl = buildLibraryUrl(path, { download: "1" });

    titleEl().textContent = title;
    badgeEl().textContent = type === "code" ? (lang || "CODE").toUpperCase() : type.toUpperCase();
    badgeEl().className = `file-badge badge-${type}`;
    openRawEl().href = rawUrl;
    openRawEl().style.display = type === "pdf" ? "" : "none";
    downloadEl().href = dlUrl;
    downloadEl().style.display = type === "info" ? "none" : "";

    dialogEl().classList.remove("is-fullscreen");
    fullscreenBtn().textContent = "全屏";

    const body = bodyEl();
    body.innerHTML = `<div class="loading-state" style="border:none;">正在解析并加载预览内容...</div>`;
    modal().hidden = false;
    document.body.style.overflow = "hidden";

    if (type === "pdf") {
      body.innerHTML = `<iframe class="pdf-frame" src="${rawUrl}#view=FitH&zoom=page-width" title="${escapeHtml(title)}"></iframe>`;
      return;
    }

    if (type === "code" || type === "csv") {
      try {
        let textUrl = buildLibraryUrl(path, { text: "1" });
        if (global.STATIC_SITE_CONFIG && global.STATIC_SITE_CONFIG.staticMode) {
          const manifest = await getStaticManifest();
          if (manifest[path]) textUrl = `./previews/${manifest[path]}`;
        }
        const resp = await fetch(textUrl);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const text = await resp.text();
        if (type === "code") {
          body.innerHTML = `<pre class="code-viewer"><code>${highlightCode(text, lang)}</code></pre>`;
        } else {
          const rows = parseCsv(text);
          body.innerHTML = renderTableHtml(
            rows.slice(0, 120),
            `共 ${Math.max(0, rows.length - 1)} 条 CSV 记录（当前展示前 ${Math.max(0, Math.min(rows.length - 1, 119))} 行）`
          );
        }
      } catch (err) {
        body.innerHTML = `<div class="empty-state" style="margin:24px;">预览加载失败（${escapeHtml(err.message)}），请点击右上角「下载文件」。</div>`;
      }
      return;
    }

    // 其余格式（DOCX / XLSX / ZIP / TAR.GZ / DOC / RAR / MXD / SAV / EXE）走静态预生成 JSON 或本地后端接口
    try {
      let apiUrl = `/api/preview?path=${encodeURIComponent(path)}`;
      if (global.STATIC_SITE_CONFIG && global.STATIC_SITE_CONFIG.staticMode) {
        const manifest = await getStaticManifest();
        if (!manifest[path]) throw new Error("未找到预生成预览数据");
        apiUrl = `./previews/${manifest[path]}`;
      }
      const resp = await fetch(apiUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      body.innerHTML = renderStructuredPreview(data);
    } catch (err) {
      body.innerHTML = `<div class="empty-state" style="margin:24px;">暂无法在线解析该文件（${escapeHtml(err.message)}），请点击右上角「下载文件」。</div>`;
    }
  }

  function closePreview() {
    modal().hidden = true;
    bodyEl().innerHTML = "";
    document.body.style.overflow = "";
  }

  function initPreviewEvents() {
    document.getElementById("closeModalBtn").addEventListener("click", closePreview);
    fullscreenBtn().addEventListener("click", () => {
      const isFull = dialogEl().classList.toggle("is-fullscreen");
      fullscreenBtn().textContent = isFull ? "退出全屏" : "全屏";
    });
    modal().addEventListener("click", (e) => {
      if (e.target === modal()) closePreview();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal().hidden) closePreview();
    });
  }

  global.PreviewModule = {
    buildLibraryUrl,
    openPreview,
    closePreview,
    initPreviewEvents,
  };
})(window);
