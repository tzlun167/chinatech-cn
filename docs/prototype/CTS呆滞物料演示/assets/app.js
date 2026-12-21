/* 列表页交互：筛选 / 搜索 / 排序 / 视图切换 / 分页 —— 字段对齐真实库存台账 */
(function () {
  var grid = document.getElementById("listRows");
  if (!grid) return;

  var PER_PAGE = 12;
  var initialQ = new URLSearchParams(location.search).get("q") || "";
  var state = { cat: "全部", brand: "全部", batch: "全部", stock: "全部", q: initialQ, sort: "stock", view: "table", page: 1 };
  var $ = function (id) { return document.getElementById(id); };

  function fmtStock(n) { return n.toLocaleString("zh-CN"); }

  function matchStockFilter(it) {
    switch (state.stock) {
      case "充足": return it.stock >= 5000;
      case "中等": return it.stock >= 2000 && it.stock < 5000;
      case "少量": return it.stock < 2000;
      default: return true;
    }
  }

  function getFiltered() {
    var q = state.q.trim().toLowerCase();
    var list = STOCK_ITEMS.filter(function (it) {
      if (state.cat !== "全部" && it.category !== state.cat) return false;
      if (state.brand !== "全部" && it.brand !== state.brand) return false;
      if (state.batch !== "全部" && it.batch !== state.batch) return false;
      if (!matchStockFilter(it)) return false;
      if (q && (it.model + " " + it.brand + " " + it.stockCode + " " + it.desc).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var key = state.sort;
    list.sort(function (a, b) {
      if (key === "stock") return b.stock - a.stock;
      if (key === "model") return a.model.localeCompare(b.model);
      if (key === "brand") return a.brand.localeCompare(b.brand) || b.stock - a.stock;
      return b.stock - a.stock;
    });
    return list;
  }

  function renderTable(list) {
    var rows = list.map(function (it) {
      var note = it.note ? '<span class="minitag warn" title="' + it.orderCode + '">' + it.note + '</span>' : "";
      return '<tr onclick="location.href=\'inventory-detail.html?id=' + encodeURIComponent(it.id) + '\'">' +
        '<td><div class="model-cell"><strong>' + it.model + '</strong>' + note + '</div><div class="sub-cell">' + it.desc + '</div></td>' +
        '<td>' + it.brand + '</td><td>' + it.category + '</td><td>' + it.batch + '</td>' +
        '<td class="num">' + fmtStock(it.stock) + '</td>' +
        '<td><a class="row-link" href="inventory-detail.html?id=' + encodeURIComponent(it.id) + '">询价 →</a></td></tr>';
    }).join("");
    grid.innerHTML = '<div class="table-wrap"><table class="stock-table"><thead><tr>' +
      '<th>型号 / 品名功能</th><th>品牌</th><th>功能分类</th><th>来源批次</th><th>库存(pcs)</th><th>操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderCards(list) {
    var cards = list.map(function (it) {
      return '<a class="product-card" href="inventory-detail.html?id=' + encodeURIComponent(it.id) + '">' +
        '<div class="product-thumb part-thumb"><span class="part-glyph">' + it.brand + '</span></div>' +
        '<div class="product-body"><span class="product-brand">' + it.brand + ' · ' + it.category + '</span>' +
        '<h3 class="product-name">' + it.model + '</h3>' +
        '<div class="sub-cell" style="font-size:11.5px;color:var(--muted);min-height:18px">' + it.desc + '</div>' +
        '<div class="card-meta"><span class="card-stock">' + it.batch + '</span>' +
        '<span class="tier-badge tier-low">库存 ' + fmtStock(it.stock) + '</span></div></div></a>';
    }).join("");
    grid.innerHTML = '<div class="product-grid">' + cards + '</div>';
  }

  function renderPagination(total) {
    var pages = Math.max(1, Math.ceil(total / PER_PAGE));
    if (state.page > pages) state.page = pages;
    var html = '<a href="#" data-page="' + Math.max(1, state.page - 1) + '">上一页</a>';
    for (var i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - state.page) <= 1) {
        html += i === state.page ? '<span class="active">' + i + '</span>' : '<a href="#" data-page="' + i + '">' + i + '</a>';
      } else if (Math.abs(i - state.page) === 2) { html += '<span class="dots">…</span>'; }
    }
    html += '<a href="#" data-page="' + Math.min(pages, state.page + 1) + '">下一页</a>';
    $("pagination").innerHTML = html;
    $("pagination").querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); state.page = Number(a.dataset.page); render(); });
    });
  }

  function render() {
    var list = getFiltered();
    var total = list.length;
    var pageList = list.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
    $("resultMeta").innerHTML = "找到 <strong>" + total + "</strong> 项物料 · 每页 " + PER_PAGE + " 条 · 库存合计 " + fmtStock(list.reduce(function (s, x) { return s + x.stock; }, 0)) + " pcs";
    if (total === 0) {
      grid.innerHTML = '<div class="empty-state"><h3>没有匹配的物料</h3><p>试试放宽筛选条件，或用更短的型号关键词搜索。</p></div>';
      $("pagination").innerHTML = "";
      return;
    }
    if (state.view === "table") renderTable(pageList); else renderCards(pageList);
    renderPagination(total);
  }

  function bindSelect(id, key) {
    var el = $(id);
    if (!el) return;
    el.addEventListener("change", function () { state[key] = el.value; state.page = 1; render(); });
  }

  document.querySelectorAll(".cat-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll(".cat-chip").forEach(function (c) { c.classList.remove("chip-active"); });
      chip.classList.add("chip-active");
      state.cat = chip.dataset.cat; state.page = 1; render();
    });
  });

  bindSelect("fBrand", "brand");
  bindSelect("fBatch", "batch");
  bindSelect("fStock", "stock");
  bindSelect("fSort", "sort");

  var searchTimer;
  $("fSearch").addEventListener("input", function (e) {
    clearTimeout(searchTimer);
    var v = e.target.value;
    searchTimer = setTimeout(function () { state.q = v; state.page = 1; render(); }, 180);
  });

  document.querySelectorAll(".view-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".view-btn").forEach(function (b) { b.classList.remove("view-active"); });
      btn.classList.add("view-active");
      state.view = btn.dataset.view; state.page = 1; render();
    });
  });

  render();
})();
