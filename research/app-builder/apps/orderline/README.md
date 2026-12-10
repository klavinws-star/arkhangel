# Orderline
Research order management app. Node 24 with built-in SQLite; no runtime npm packages. Demo is single-user on loopback. Start:
```powershell
$parent = 'D:\ArkhangelDevelopment\AppBuilderLab\runtime'
New-Item -ItemType Directory -Force $parent | Out-Null
node .\server.cjs $parent
```
Open http://127.0.0.1:18745/. Server prints WORKSPACE. New workspace seeds seven fictional example orders, not actual user orders. Stop Ctrl+C. Resume: node server.cjs <parent> <printed-workspace-path>. DB is orders.db in workspace. No arbitrary client path or SQL. Do not run two servers for the same workspace; application is not OS sandbox. To back up, stop all connections and preserve database and any sidecars together; no backup/restore UI or tested backup procedure yet.
Create/edit/cancel by status, unique order reference, search/status filter, aggregate count/value/progress, import and export CSV. Export is whole database (not filtered), monetary amounts in RUB, no tax/accounting or inventory model. CSV exact header reference,customer,item,quantity,unit_price,status. UTF-8 comma separated, quotes allowed, status new/work/done/cancelled. Max 500 rows/128KB per import, 5000 orders, 20000 receipts, 50 in-memory page sessions. Text starting with spreadsheet formula prefix is rejected. Import all-or-nothing, never updates existing rows. No deletion (cancel status). Migration v1->v2 adds revisions and receipts. Future version rejected. Unknown response checked by persisted receipt; missing receipt remains blocked in that browser session pending manual review. No automatic replay. SessionStorage is not crash-durable across all browser modes.
Tests: set PLAYWRIGHT_CORE to approved installed module and CHROME_PATH to installed Chrome; node test.cjs. Temporary fixtures; browser synthetic records only. Evidence cycle03/evidence. Known gaps: no power-loss/disk-full qualification, no multiuser authentication, no independent security/aesthetic review, no live ARKHANGEL dispatch.
