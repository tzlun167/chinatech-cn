/* 详情页：按 URL 参数 id 从 STOCK_ITEMS 取数并填充 —— 字段对齐真实库存台账 */
(function () {
  var params = new URLSearchParams(location.search);
  var id = params.get("id") || STOCK_ITEMS[0].id;
  var it = STOCK_ITEMS.find(function (x) { return x.id === id; }) || STOCK_ITEMS[0];
  var $ = function (i) { return document.getElementById(i); };

  function fmt(n) { return n.toLocaleString("zh-CN"); }

  document.title = it.model + " — 呆滞物料 · 上海優電 CTS";
  $("crumbModel").textContent = it.model;
  $("detailBrand").textContent = it.brand;
  $("detailTitle").textContent = it.model;
  $("detailDesc").textContent = it.desc + (it.note ? "（备注：" + it.note + "）" : "");
  $("catChip").textContent = it.category;
  $("catChip").href = "inventory.html";
  $("partGlyph").textContent = it.brand;
  $("thumbGlyph").textContent = it.brand;

  var specs = [
    ["原厂品牌", it.brand],
    ["标准订购料号", it.model],
    ["库存料号", it.stockCode],
    ["品名／功能", it.desc],
    ["功能分类", it.category],
    ["来源批次", it.batch],
    ["库存数量", fmt(it.stock) + " pcs"],
    ["物料状态", it.condition],
    ["封装 / 货值", "待补充 / 待评估"],
    ["标准料号原文", it.orderCode]
  ];
  $("specBody").innerHTML = specs.map(function (r) {
    return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>";
  }).join("");

  $("inquiryPre").value = "我想求购 " + it.model + "（" + it.brand + "，库存料号 " + it.stockCode + "，" + it.batch + "），现有库存 " + fmt(it.stock) + " pcs，请报价与交期。";
  $("iqQty").placeholder = "如 1000 pcs";

  $("detailTags").innerHTML = '<span class="tier-badge tier-low">' + it.category + '</span> <span class="tier-badge tier-low">' + it.batch + '</span>';

  var related = STOCK_ITEMS.filter(function (x) { return x.id !== it.id && x.category === it.category; }).slice(0, 4);
  if (related.length < 4) {
    STOCK_ITEMS.filter(function (x) { return x.id !== it.id && related.indexOf(x) === -1; }).slice(0, 4 - related.length).forEach(function (x) { related.push(x); });
  }
  $("relatedGrid").innerHTML = related.map(function (r) {
    return '<a class="product-card" href="inventory-detail.html?id=' + encodeURIComponent(r.id) + '">' +
      '<div class="product-thumb part-thumb"><span class="part-glyph">' + r.brand + '</span></div>' +
      '<div class="product-body"><span class="product-brand">' + r.brand + ' · ' + r.category + '</span>' +
      '<h3 class="product-name">' + r.model + '</h3><span class="product-model">' + fmt(r.stock) + ' pcs · ' + r.batch + '</span></div></a>';
  }).join("");

  $("inquiryForm").addEventListener("submit", function (e) {
    e.preventDefault();
    $("inquiryResult").style.display = "block";
    $("inquiryResult").scrollIntoView({ behavior: "smooth", block: "center" });
  });
})();
