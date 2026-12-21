/**
 * 生成电子原料批量导入 Excel 範本（import-template.xlsx）
 * 執行：npx tsx scripts/make-import-template.mts
 * 產出：app/import-template.xlsx（欄位說明 + 15 筆真實資料示例）
 */
import * as XLSX from 'xlsx'

const guide = [
  ['欄位', '必填', '說明'],
  ['型号', '✓', '唯一鍵；重複型號=更新該筆（冪等，可重複上傳）'],
  ['品牌', '✓', '例：TI、ADI'],
  ['功能分类', '', '對齊台账：BMS 前端／充電管理／電池保護／電池監控／電池計量／電源控制／電源管理 IC（自由文字亦可）'],
  ['品类', '', 'ic／discrete／passive／connector／sensor；留空預設 ic'],
  ['封装', '', '例：PWR-14；留空預設「待补充」'],
  ['货值档', '', '高／中／低（或 high/medium/low）；留空預設 中'],
  ['库存数量', '✓', '數字（pcs）；前台顯示檔位自動判定 ≥5000 充足／2000-4999 中等／<2000 少量'],
  ['来源批次', '', '例：11/06 原库存、11/09 新增（前台可批次篩選）'],
  ['物料说明', '', '留空自動生成'],
  ['台账料号', '', '標準訂購料號（併入詳情頁規格表）'],
  ['备注', '', '例：待核对、同 G4（併入詳情頁規格表）'],
  ['状态', '', 'published／草稿；留空預設 published'],
  [],
  ['使用方式', ''],
  ['1', '後台管理員：Payload 後台 → 電子原料 → 上方「批量導入」說明，或直接執行 npm run import:materials -- 檔案.xlsx'],
  ['2', '本範本第二個工作表「库存数据」可直接覆寫後上傳'],
]

// 第二工作表：15 筆真實資料示例（與 data.js 一致）
const sample = [
  ['型号', '品牌', '功能分类', '品类', '封装', '货值档', '库存数量', '来源批次', '物料说明', '台账料号', '备注', '状态'],
  ['BQ20Z655DBTR-R1', 'TI', '电池计量', 'ic', '待补充', '中', 3627, '11/06 原库存', 'Gas Gauge。', 'BQ20Z655DBTR-R1（待核对）', '待核对', 'published'],
  ['BQ78350DBTR', 'TI', '电池计量', 'ic', '待补充', '中', 1173, '11/06 原库存', 'Gas Gauge & Battery Management Controller。', 'BQ78350DBTR', '', 'published'],
  ['BQ4050RSMR', 'TI', '电池计量', 'ic', '待补充', '中', 1500, '11/06 原库存', 'Gas Gauge。', 'BQ4050RSMR', '', 'published'],
  ['LM5069MM-2/NOPB', 'TI', '电源控制', 'ic', '待补充', '中', 1000, '11/06 原库存', 'Positive Hot Swap Controller。', 'LM5069MM-2/NOPB', '', 'published'],
  ['BQ34Z100PWR-G1', 'TI', '电池计量', 'ic', '待补充', '中', 14700, '11/06 原库存', 'Fuel Gauge。', 'BQ34Z100PWR-G1', '', 'published'],
  ['BQ29412DCTR', 'TI', '电池保护', 'ic', '待补充', '中', 5300, '11/09 新增', '电池过压保护。', 'BQ29412DCTR（同 G4）', '同 G4', 'published'],
  ['BQ77908ADBTR', 'TI', '电池保护', 'ic', '待补充', '中', 1100, '11/09 新增', '多节锂电精密保护器。', 'BQ77908ADBTR / ADBT', '', 'published'],
  ['BQ76PL102RGTT', 'TI', '电池监控', 'ic', '待补充', '中', 1635, '11/09 新增', 'PowerLAN 电池监控。', 'BQ76PL102RGTT / RGTR', '', 'published'],
  ['BQ78PL116RGZT', 'TI', '电源管理 IC', 'ic', '待补充', '中', 1750, '11/09 新增', 'PowerPump 主控。', 'BQ78PL116RGZT / RGZR', '', 'published'],
  ['BQ24600RVAR', 'TI', '充电管理', 'ic', '待补充', '中', 2600, '11/09 新增', '充电控制 IC。', 'BQ24600RVAR / RVAT', '', 'published'],
  ['BQ7694000DBTR', 'TI', 'BMS 前端', 'ic', '待补充', '中', 1550, '11/09 新增', '9–15 串 BMS 模拟前端。', 'BQ7694000DBTR / DBT', '', 'published'],
  ['LTC4020EUHF#PBF', 'ADI', '充电管理', 'ic', '待补充', '中', 4485, '11/16 追加', '55V 升降压多化学充电控制器。', 'LTC4020EUHF#PBF（待核对）', '待核对', 'published'],
  ['BQ294703DSGR', 'TI', '电池保护', 'ic', '待补充', '中', 6375, '11/16 追加', '2–4 串锂电二级过压保护。', 'BQ294703DSGR（DSGT 为小卷同元件）', '', 'published'],
  ['BQ76200PWR', 'TI', '电池保护', 'ic', '待补充', '中', 573, '11/17 追加', '100V 高侧 NFET 电池保护驱动器。', 'BQ76200PWR', '', 'published'],
  ['BQ7693000DBTR', 'TI', 'BMS 前端', 'ic', '待补充', '中', 633, '11/17 追加', '6–10 串 BMS 模拟前端（BQ76930）。', 'BQ7693000DBTR', '', 'published'],
]

const wb = XLSX.utils.book_new()
const wsGuide = XLSX.utils.aoa_to_sheet(guide)
wsGuide['!cols'] = [{ wch: 12 }, { wch: 6 }, { wch: 90 }]
XLSX.utils.book_append_sheet(wb, wsGuide, '填寫說明')
const wsSample = XLSX.utils.aoa_to_sheet(sample)
wsSample['!cols'] = Array.from({ length: 12 }, (_, i) => ({ wch: i === 8 ? 42 : 18 }))
XLSX.utils.book_append_sheet(wb, wsSample, '库存数据')
XLSX.writeFile(wb, 'import-template.xlsx')
console.log('已生成 import-template.xlsx（工作表：填寫說明 + 库存数据 15 筆示例）')
