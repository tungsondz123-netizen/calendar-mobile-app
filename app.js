
const DB_NAME = 'insurance-mobile-pwa-v8-4';
const ORDERS_STORE = 'orders';
const NOTES_STORE = 'notes';
const SETTINGS_KEY = 'insurance-mobile-pwa-settings-v8-4';
const META_KEY = 'insurance-mobile-pwa-meta-v8-4';
const DELETED_NOTES_KEY = 'insurance-mobile-pwa-deleted-notes-v1';
const STATUS_CODES = ['', 'y', 'x', 'k'];
const STATUS_TEXT = { '': 'Chưa xử lý', y: 'Chờ TT', x: 'Đã TT', k: 'Không tái tục' };
const STATUS_CLASS = { '': 'status-chua', y: 'status-y', x: 'status-x', k: 'status-k' };
const DEFAULT_SETTINGS = {
  backendUrl: '',
  appKey: '',
  sheetName: 'BH OTO 2025, BH Khác 2025',
  autoSync: false
};

const state = {
  currentDate: new Date(),
  selectedDate: toDateInputValue(new Date()),
  activeOrderId: null,
  orders: [],
  notes: [],
  searchText: '',
  statusFilter: 'ALL',
  currentView: 'calendar',
  settings: loadSettings(),
  syncState: 'local',
  syncMessage: 'Đang dùng dữ liệu lưu trên máy.',
  lastSyncAt: loadMeta().lastSyncAt || '',
  selectedNoteId: null,
  deletedNoteIds: loadDeletedNotes(),
};

const el = {};
const ids = ['monthTitle','subTitle','statTotal','statUrgent','statRenewal','calendarGrid','agendaList','agendaTitle','agendaSub','daySheet','detailSheet','settingsSheet','sheetBackdrop','sheetDateTitle','sheetDateSub','dayOrdersList','orderForm','orderId','customerName','orderDate','orderTime','policyNumber','phone','insuranceType','statusDisplay','note','detailTitle','orderCardTemplate','searchInput','statusFilters','calendarView','agendaView','navCalendarBtn','navAgendaBtn','syncBadge','syncText','backendUrlInput','appKeyInput','sheetNameInput','autoSyncInput','cycleStatusBtn','deleteBtn','prevMonthBtn','nextMonthBtn','todayBtn','upcomingBtn','openSettingsBtn','pullBtn','mergeBtn','testConnectionBtn','saveSettingsBtn','pullSettingsBtn','mergeSettingsBtn','closeDaySheetBtn','closeDetailSheetBtn','closeSettingsSheetBtn','agendaRefreshBtn','openTodayNotesBtn','newOrderBtn','detailMeta','statusCode','monthLabel','contact','plateModel','openNotesFromDetailBtn','notesSheet','closeNotesSheetBtn','notesTitle','notesSub','notesList','noteTitleInput','noteContentInput','newNoteBtn','saveNoteBtn','deleteNoteBtn','upcomingSheet','closeUpcomingSheetBtn','upcomingList','upcomingSub','searchSuggestions'];
ids.forEach(id => el[id] = document.getElementById(id));

init();
async function init(){
  bindEvents();
  hydrateSettingsForm();
  await loadLocalData();
  if (!state.orders.length && hasBackend()) {
    try { await pullFromSheet({replaceLocal:true, silent:true}); } catch {}
  }
  renderAll();
  registerServiceWorker();
}

function bindEvents(){
  el.prevMonthBtn?.addEventListener('click',()=>changeMonth(-1));
  el.nextMonthBtn?.addEventListener('click',()=>changeMonth(1));
  el.todayBtn?.addEventListener('click',goToday);
  el.closeDaySheetBtn?.addEventListener('click',closeSheets);
  el.closeDetailSheetBtn?.addEventListener('click',closeSheets);
  el.closeSettingsSheetBtn?.addEventListener('click',closeSheets);
  el.closeNotesSheetBtn?.addEventListener('click',closeSheets);
  el.closeUpcomingSheetBtn?.addEventListener('click',closeSheets);
  el.deleteBtn?.addEventListener('click',closeSheets);
  el.upcomingBtn?.addEventListener('click',openUpcomingSheet);
  el.openTodayNotesBtn?.addEventListener('click',goToDayPrompt);
  el.newOrderBtn?.addEventListener('click',()=>openNotesSheet(state.selectedDate));
  el.openNotesFromDetailBtn?.addEventListener('click',()=>openNotesSheet(state.selectedDate));
  el.cycleStatusBtn?.addEventListener('click',cycleCurrentStatus);
  el.openSettingsBtn?.addEventListener('click',openSettingsSheet);
  el.pullBtn?.addEventListener('click',()=>pullFromSheet({replaceLocal:true}));
  el.mergeBtn?.addEventListener('click',syncTwoWay);
  el.testConnectionBtn?.addEventListener('click',testConnection);
  el.saveSettingsBtn?.addEventListener('click',saveSettingsFromForm);
  el.pullSettingsBtn?.addEventListener('click',()=>pullFromSheet({replaceLocal:true}));
  el.mergeSettingsBtn?.addEventListener('click',syncTwoWay);
  el.agendaRefreshBtn?.addEventListener('click',renderAgenda);
  el.sheetBackdrop?.addEventListener('click',closeSheets);
  el.searchInput?.addEventListener('input', e=>{ state.searchText=e.target.value.trim(); renderSearchSuggestions(); });
  el.searchInput?.addEventListener('focus', ()=>renderSearchSuggestions());
  document.addEventListener('click', (e)=>{ if(!e.target.closest('.search-wrap')) hideSearchSuggestions(); });
  el.statusFilters?.addEventListener('click',e=>{
    const btn=e.target.closest('.filter-chip'); if(!btn) return;
    state.statusFilter=btn.dataset.status;
    [...el.statusFilters.querySelectorAll('.filter-chip')].forEach(n=>n.classList.toggle('active', n===btn));
    renderAll();
  });
  el.navCalendarBtn?.addEventListener('click',()=>switchView('calendar'));
  el.navAgendaBtn?.addEventListener('click',()=>switchView('agenda'));
  el.newNoteBtn?.addEventListener('click', clearNoteEditor);
  el.saveNoteBtn?.addEventListener('click', saveCurrentNote);
  el.deleteNoteBtn?.addEventListener('click', deleteCurrentNote);
}

async function loadLocalData(){
  const db = await openDb();
  state.orders = await readAllFromStore(db, ORDERS_STORE, normalizeOrder);
  state.notes = await readAllFromStore(db, NOTES_STORE, normalizeNote);
}
async function persistLocalData(){
  const db = await openDb();
  await replaceStore(db, ORDERS_STORE, state.orders.map(normalizeOrder));
  await replaceStore(db, NOTES_STORE, state.notes.map(normalizeNote));
}
function openDb(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,2);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains(ORDERS_STORE)) db.createObjectStore(ORDERS_STORE,{keyPath:'id'});
      if(!db.objectStoreNames.contains(NOTES_STORE)) db.createObjectStore(NOTES_STORE,{keyPath:'id'});
    };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
function readAllFromStore(db, storeName, normalizer){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,'readonly');
    const req=tx.objectStore(storeName).getAll();
    req.onsuccess=()=>resolve((req.result||[]).map(normalizer)); req.onerror=()=>reject(req.error);
  });
}
function replaceStore(db, storeName, items){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,'readwrite'); const store=tx.objectStore(storeName); store.clear(); items.forEach(i=>store.put(i));
    tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error);
  });
}
function normalizeOrder(order={}){
  const startDate = normalizeDateValue(order.startDate || order.start_date || '');
  const endDate = normalizeDateValue(order.endDate || order.end_date || order.date || '');
  const startDateDisplay = formatDisplayDate(startDate);
  const endDateDisplay = formatDisplayDate(endDate);
  return {
    id: String(order.id || generateId()),
    sourceSheet: order.sourceSheet || order.sheet_name || '',
    sourceRow: String(order.sourceRow || order.row_idx || ''),
    category: order.category || '',
    contractNo: order.contractNo || order.contract_no || '',
    invoiceNo: order.invoiceNo || order.invoice_no || '',
    customerName: order.customerName || order.customer || '',
    address: order.address || '',
    contact: order.contact || '',
    policyType: order.policyType || order.policy_type || '',
    monthLabel: order.monthLabel || order.month_label || '',
    model: order.model || '',
    plate: order.plate || '',
    startDate,
    endDate,
    startDateDisplay,
    endDateDisplay,
    revenue: String(order.revenue || ''),
    totalPayment: String(order.totalPayment || order.total_payment || ''),
    statusCode: STATUS_CODES.includes(order.statusCode) ? order.statusCode : (STATUS_CODES.includes(order.status_code) ? order.status_code : ''),
    note: order.note || '',
    updatedAt: order.updatedAt || order.updated_at || new Date().toISOString()
  };
}
function normalizeNote(note={}){
  return {
    id: String(note.id || generateId()),
    date: note.date || state.selectedDate || toDateInputValue(new Date()),
    title: (note.title || '').trim(),
    content: (note.content || '').trim(),
    updatedAt: note.updatedAt || new Date().toISOString()
  };
}
function renderAll(){ renderCalendar(); renderAgenda(); renderStats(); updateSubtitle(); updateSyncUi(); renderSearchSuggestions(); }
function renderCalendar(){
  const year=state.currentDate.getFullYear(), month=state.currentDate.getMonth();
  el.monthTitle.textContent=`Tháng ${String(month+1).padStart(2,'0')}/${year}`; el.calendarGrid.innerHTML='';
  const first=new Date(year,month,1); const firstWeekday=(first.getDay()+6)%7; const start=new Date(year,month,1-firstWeekday); const today=toDateInputValue(new Date());
  const filtered=getFilteredOrders();
  for(let i=0;i<42;i++){
    const d=new Date(start); d.setDate(start.getDate()+i); const key=toDateInputValue(d);
    const dayOrders=filtered.filter(o=>o.endDate===key).sort(sortByDateTime);
    const dayNotes=getNotesForDay(key);
    const btn=document.createElement('button'); btn.className='day-cell';
    if(d.getMonth()!==month) btn.classList.add('outside'); if(key===today) btn.classList.add('today'); if(key===state.selectedDate) btn.classList.add('selected');
    const agg=aggregateDayStatus(dayOrders); if(agg) btn.classList.add(`day-tone-${agg}`); if(dayNotes.length) btn.classList.add('has-note');
    const tagValues=[...new Set(dayOrders.map(o=>displayBadgeCode(o)).filter(Boolean))].slice(0,2);
    const pills=tagValues.map(tag=>`<div class="event-pill ${STATUS_CLASS[dayOrders.find(o=>displayBadgeCode(o)===tag)?.statusCode || '']}">${escapeHtml(tag)}</div>`).join('');
    const noteDot=dayNotes.length?`<span class="note-indicator" title="${dayNotes.length} ghi chú">${dayNotes.length}</span>`:'';
    btn.innerHTML=`<div class="day-top">${noteDot}<span class="day-num">${d.getDate()}</span></div><div class="day-events">${pills}</div>`;
    btn.addEventListener('click',()=>{state.selectedDate=key; renderCalendar(); openDaySheet(key);});
    el.calendarGrid.appendChild(btn);
  }
}
function renderAgenda(){
  const orders=getFilteredOrders().slice().sort(sortByDateTime); el.agendaTitle.textContent='Danh sách đơn'; el.agendaSub.textContent=`${orders.length} kết quả`; el.agendaList.innerHTML='';
  if(!orders.length){ const empty=document.createElement('div'); empty.className='order-card'; empty.innerHTML='<p class="order-note">Chưa có dữ liệu phù hợp.</p>'; el.agendaList.appendChild(empty); return; }
  orders.forEach(o=>el.agendaList.appendChild(buildOrderCard(o)));
}
function renderStats(){
  const monthOrders=state.orders.filter(o=>{if(!o.endDate) return false; const d=new Date(o.endDate+'T00:00:00'); return d.getFullYear()===state.currentDate.getFullYear() && d.getMonth()===state.currentDate.getMonth();});
  el.statTotal.textContent=monthOrders.length; el.statUrgent.textContent=monthOrders.filter(o=>o.statusCode==='y').length; el.statRenewal.textContent=monthOrders.filter(o=>o.statusCode==='x').length;
}
function updateSubtitle(){
  const parts=[];
  if(state.searchText) parts.push('Đang tìm kiếm');
  if(state.statusFilter!=='ALL') parts.push(`Lọc: ${state.statusFilter}`);
  if(getNotesForDay(state.selectedDate).length) parts.push(`${getNotesForDay(state.selectedDate).length} ghi chú ngày`);
  if(el.subTitle) el.subTitle.textContent=parts.join(' • ');
}

function buildOrderCard(order){
  const node=el.orderCardTemplate.content.firstElementChild.cloneNode(true);
  node.querySelector('.order-name').textContent=order.customerName || order.contractNo || order.plate || order.invoiceNo || 'Chưa có tên';
  node.querySelector('.order-meta').textContent=[order.contractNo || 'Chưa có mã', order.invoiceNo ? `HĐ ${order.invoiceNo}` : '', order.plate || '', order.sourceSheet || '', order.endDateDisplay || formatDisplayDate(order.endDate) || ''].filter(Boolean).join(' • ');
  node.querySelector('.order-note').textContent=[order.policyType || '', order.address || '', order.contact || ''].filter(Boolean).join(' • ') || 'Không có ghi chú hồ sơ';
  const badge=node.querySelector('.order-status-badge'); badge.textContent=statusText(order.statusCode); badge.classList.add(STATUS_CLASS[order.statusCode]);
  node.querySelector('.action-open').addEventListener('click',()=>openOrderDetail(order));
  node.querySelector('.action-status').addEventListener('click',()=>cycleOrderStatus(order));
  return node;
}
function openDaySheet(dateKey){
  const orders=getFilteredOrders().filter(o=>o.endDate===dateKey).sort(sortByDateTime); const notes=getNotesForDay(dateKey); const dateObj=parseIsoDate(dateKey);
  el.sheetDateTitle.textContent=formatLongDate(dateObj); el.sheetDateSub.textContent=`${orders.length} đơn • ${notes.length} ghi chú`; el.dayOrdersList.innerHTML='';
  const noteCard=document.createElement('div'); noteCard.className='order-card';
  noteCard.innerHTML=`<div class="day-note-head"><strong>Ghi chú ngày</strong><button class="pill-btn small action-manage-note">Mở ghi chú</button></div><p class="order-note">${notes.length ? escapeHtml(notes.map(n=>n.title||'Không tiêu đề').join(' | ')) : 'Chưa có ghi chú cho ngày này.'}</p>`;
  noteCard.querySelector('.action-manage-note').addEventListener('click',()=>openNotesSheet(dateKey)); el.dayOrdersList.appendChild(noteCard);
  if(!orders.length){ const empty=document.createElement('div'); empty.className='order-card'; empty.innerHTML='<p class="order-note">Không có hồ sơ phù hợp trong ngày này.</p>'; el.dayOrdersList.appendChild(empty); }
  else orders.forEach(o=>el.dayOrdersList.appendChild(buildOrderCard(o)));
  showSheet(el.daySheet);
}
function openOrderDetail(order){
  state.activeOrderId=order.id; state.selectedDate=order.endDate || state.selectedDate;
  el.detailTitle.textContent='Chi tiết hồ sơ'; el.orderId.value=order.id; el.statusCode.value=order.statusCode || '';
  el.customerName.value=order.customerName || ''; el.orderDate.value=order.endDateDisplay || formatDisplayDate(order.endDate) || ''; el.orderTime.value=order.startDateDisplay || formatDisplayDate(order.startDate) || ''; el.policyNumber.value=order.contractNo || ''; el.phone.value=order.invoiceNo || '';
  el.insuranceType.value=order.policyType || ''; el.monthLabel.value=order.monthLabel || ''; el.contact.value=order.contact || ''; el.plateModel.value=[order.plate || '', order.model || ''].filter(Boolean).join(' / ');
  el.statusDisplay.value=statusText(order.statusCode); el.note.value=[order.address || '', order.note || '', order.revenue?`Doanh thu: ${order.revenue}`:'', order.totalPayment?`Tổng TT: ${order.totalPayment}`:'', order.monthLabel?`Tháng: ${order.monthLabel}`:''].filter(Boolean).join('\n');
  el.detailMeta.innerHTML=`<strong>${escapeHtml(order.sourceSheet || '')}</strong> • Dòng ${escapeHtml(order.sourceRow || '')}<br>${escapeHtml(order.category || '')}`;
  showSheet(el.detailSheet);
}
async function cycleOrderStatus(order){
  const previous=order.statusCode || ''; const next=nextStatusCode(order.statusCode); order.statusCode=next; order.updatedAt=new Date().toISOString();
  const idx=state.orders.findIndex(o=>o.id===order.id); if(idx>=0) state.orders[idx]=normalizeOrder(order); await persistLocalData(); renderAll();
  if(state.activeOrderId===order.id){ el.statusCode.value=next; el.statusDisplay.value=statusText(next); }
  if(!el.daySheet.classList.contains('hidden')) openDaySheet(state.selectedDate);
  if(hasBackend() && order.sourceSheet && order.sourceSheet !== '__APP_ONLY__'){
    try{ setSyncState('syncing','Đang cập nhật trạng thái lên Google Sheets...'); const res=await apiPost('updateStatus',{items:[{id:order.id,sourceSheet:order.sourceSheet,sourceRow:order.sourceRow,statusCode:next}]}); if(!res.ok) throw new Error(res.error||'Không cập nhật được trạng thái.'); setSyncState('online',`Đã cập nhật trạng thái ${statusText(next)}.`);}catch(error){ order.statusCode=previous; order.updatedAt=new Date().toISOString(); if(idx>=0) state.orders[idx]=normalizeOrder(order); await persistLocalData(); renderAll(); if(state.activeOrderId===order.id){ el.statusCode.value=previous; el.statusDisplay.value=statusText(previous); } setSyncState('error',error.message||'Cập nhật trạng thái thất bại.'); alert(error.message||'Cập nhật trạng thái thất bại.'); }
  }
}
function cycleCurrentStatus(){ const order=state.orders.find(o=>o.id===el.orderId.value); if(order) cycleOrderStatus(order); }
function openSettingsSheet(){ hydrateSettingsForm(); showSheet(el.settingsSheet); }
function hydrateSettingsForm(){ el.backendUrlInput.value=state.settings.backendUrl||''; if(el.appKeyInput) el.appKeyInput.value=state.settings.appKey||''; el.sheetNameInput.value=state.settings.sheetName||DEFAULT_SETTINGS.sheetName; el.autoSyncInput.checked=!!state.settings.autoSync; }
function saveSettingsFromForm(){ state.settings={ backendUrl:el.backendUrlInput.value.trim(), appKey:(el.appKeyInput?.value||'').trim(), sheetName:(el.sheetNameInput.value.trim()||DEFAULT_SETTINGS.sheetName), autoSync:!!el.autoSyncInput.checked }; localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); updateSyncUi(); alert('Đã lưu cấu hình. Có thể nhập nhiều sheet, ví dụ: BH OTO 2025, BH Khác 2025'); }
function loadSettings(){ try{ return {...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'))}; }catch{return {...DEFAULT_SETTINGS};} }
function loadMeta(){ try{return JSON.parse(localStorage.getItem(META_KEY)||'{}');}catch{return {};} }
function saveMeta(meta){ localStorage.setItem(META_KEY, JSON.stringify({...loadMeta(), ...meta})); }
function loadDeletedNotes(){ try{return JSON.parse(localStorage.getItem(DELETED_NOTES_KEY)||'{}');}catch{return {};} }
function saveDeletedNotes(map){ localStorage.setItem(DELETED_NOTES_KEY, JSON.stringify(map||{})); }
function markNoteDeleted(id, updatedAt=new Date().toISOString()){ if(!id) return; state.deletedNoteIds[id]=updatedAt; saveDeletedNotes(state.deletedNoteIds); }
function unmarkNoteDeleted(id){ if(!id) return; if(state.deletedNoteIds[id]){ delete state.deletedNoteIds[id]; saveDeletedNotes(state.deletedNoteIds); } }
function pruneDeletedNotes(remoteNotes=[]){ const remoteIds=new Set((remoteNotes||[]).map(n=>String(n.id||''))); Object.keys(state.deletedNoteIds).forEach(id=>{ if(!remoteIds.has(id)){ delete state.deletedNoteIds[id]; } }); saveDeletedNotes(state.deletedNoteIds); }
function isDeletedNote(note){ const id=String(note?.id||''); if(!id) return false; return !!state.deletedNoteIds[id]; }
function setSyncState(kind,message){ state.syncState=kind; state.syncMessage=message; if(kind==='online'){ state.lastSyncAt=new Date().toISOString(); saveMeta({lastSyncAt:state.lastSyncAt}); } updateSyncUi(); }
function updateSyncUi(){ const labels={local:'Chưa kết nối', online:'Đã đồng bộ', syncing:'Đang đồng bộ', error:'Lỗi kết nối'}; el.syncBadge.className=`sync-badge ${state.syncState}`; el.syncBadge.textContent=labels[state.syncState]||'Cục bộ'; let text=state.syncMessage; if(state.lastSyncAt){ text += ` • Lần cuối: ${new Date(state.lastSyncAt).toLocaleString('vi-VN')}`; } if(hasBackend()) text += ` • Sheet: ${state.settings.sheetName}`; el.syncText.textContent=text; document.querySelector('.sync-panel')?.classList.add('compact'); }
function hasBackend(){ return /^https?:\/\//i.test(state.settings.backendUrl||''); }
function requireBackend(){ if(!hasBackend()){ openSettingsSheet(); throw new Error('Bạn chưa nhập Apps Script Web App URL.'); } if(!(state.settings.appKey||'').trim()){ openSettingsSheet(); throw new Error('Bạn chưa nhập App Key.'); } }
async function testConnection(){ try{ saveSettingsFromForm(); requireBackend(); setSyncState('syncing','Đang kiểm tra kết nối...'); const res=await apiGet('ping'); if(!res.ok) throw new Error(res.error||'Không kiểm tra được kết nối.'); setSyncState('online',`Kết nối thành công với ${state.settings.sheetName}.`); alert('Kết nối thành công.'); }catch(error){ setSyncState('error',error.message||'Không kết nối được Google Sheets.'); alert(error.message||'Không kết nối được Google Sheets.'); } }
async function pullFromSheet({replaceLocal=true, silent=false}={}){ try{ if(el.settingsSheet && !el.settingsSheet.classList.contains('hidden')) saveSettingsFromForm(); requireBackend(); if(!silent) setSyncState('syncing','Đang tải dữ liệu từ Google Sheets...'); const res=await apiGet('list'); if(!res.ok) throw new Error(res.error||'Không tải được dữ liệu.'); const remoteOrders=(res.orders||[]).map(normalizeOrder); const remoteNotes=(res.notes||[]).map(normalizeNote); state.orders=replaceLocal?remoteOrders:mergeOrders(state.orders,remoteOrders); state.notes=mergeNotes(state.notes,remoteNotes,{respectDeleted:true}); pruneDeletedNotes(remoteNotes); await persistLocalData(); renderAll(); if(!silent){ const counts=res.counts||{}; const parts=[]; if(typeof counts.oto==='number') parts.push(`OTO ${counts.oto}`); if(typeof counts.khac==='number') parts.push(`KHÁC ${counts.khac}`); setSyncState('online',`Đã tải ${remoteOrders.length} hồ sơ${parts.length?` (${parts.join(' • ')})`:''} và ${remoteNotes.length} ghi chú.`);} closeSheets(); }catch(error){ if(!silent){ setSyncState('error',error.message||'Tải Google Sheets thất bại.'); alert(error.message||'Tải Google Sheets thất bại.'); } throw error; } }
async function syncTwoWay(){ try{ if(el.settingsSheet && !el.settingsSheet.classList.contains('hidden')) saveSettingsFromForm(); requireBackend(); setSyncState('syncing','Đang đồng bộ ghi chú và dữ liệu...'); const remote=await apiGet('list'); if(!remote.ok) throw new Error(remote.error||'Không đọc được Google Sheets.'); const remoteOrders=(remote.orders||[]).map(normalizeOrder); const remoteNotes=(remote.notes||[]).map(normalizeNote); const mergedOrders=mergeOrders(state.orders, remoteOrders).sort(sortByDateTime); const pushedNotes = await pushNotesOnly(remoteNotes);
    state.orders = mergedOrders; state.notes = pushedNotes; await persistLocalData(); renderAll(); setSyncState('online',`Đã đồng bộ ${mergedOrders.length} hồ sơ và ${pushedNotes.length} ghi chú.`); closeSheets(); }catch(error){ setSyncState('error',error.message||'Đồng bộ thất bại.'); alert(error.message||'Đồng bộ thất bại.'); } }
async function pushNotesOnly(prefetchedRemoteNotes=null){
  let remoteNotes;
  if(Array.isArray(prefetchedRemoteNotes)){
    remoteNotes = prefetchedRemoteNotes.map(normalizeNote);
  }else{
    const remote = await apiGet('list');
    if(!remote.ok) throw new Error(remote.error||'Không đọc được ghi chú từ Google Sheets.');
    remoteNotes = (remote.notes||[]).map(normalizeNote);
  }
  const notesToPush = buildNotesForPush(state.notes, remoteNotes);
  const pushRes = await apiPost('replaceNotes',{notes:notesToPush});
  if(!pushRes.ok) throw new Error(pushRes.error||'Không ghi được ghi chú lên Google Sheets.');
  state.notes = notesToPush;
  return notesToPush;
}
function buildNotesForPush(localNotes, remoteNotes){
  const merged = mergeNotes(localNotes, remoteNotes, {respectDeleted:true, keepDeleted:false});
  return merged.filter(note => !isDeletedNote(note));
}
function mergeOrders(localOrders, remoteOrders){ const map=new Map(); [...localOrders,...remoteOrders].forEach(order=>{ const n=normalizeOrder(order); const ex=map.get(n.id); if(!ex){ map.set(n.id,n); return; } const a=Date.parse(ex.updatedAt||0)||0, b=Date.parse(n.updatedAt||0)||0; if(b>=a) map.set(n.id,n); }); return [...map.values()]; }
function mergeNotes(localNotes, remoteNotes, options={}){ const {respectDeleted=true, keepDeleted=false}=options; const map=new Map(); [...(localNotes||[]),...(remoteNotes||[])].forEach(note=>{ const n=normalizeNote(note); if(!n.id) return; if(respectDeleted && isDeletedNote(n)){ if(keepDeleted) map.delete(n.id); return; } const ex=map.get(n.id); if(!ex){ map.set(n.id,n); return; } const a=Date.parse(ex.updatedAt||0)||0, b=Date.parse(n.updatedAt||0)||0; if(b>=a) map.set(n.id,n); }); if(respectDeleted && !keepDeleted){ Object.keys(state.deletedNoteIds||{}).forEach(id=>map.delete(id)); } return [...map.values()].sort((a,b)=>`${a.date} ${a.title}`.localeCompare(`${b.date} ${b.title}`)); }
async function apiGet(action){ const url=new URL(state.settings.backendUrl); url.searchParams.set('action',action); url.searchParams.set('sheetName', state.settings.sheetName || DEFAULT_SETTINGS.sheetName); url.searchParams.set('appKey', state.settings.appKey || ''); const response=await fetch(url.toString(),{method:'GET', cache:'no-store'}); return await response.json(); }
async function apiPost(action,payload){ const response=await fetch(state.settings.backendUrl,{method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({action, appKey: state.settings.appKey || '', sheetName: state.settings.sheetName || DEFAULT_SETTINGS.sheetName, ...payload})}); return await response.json(); }

function normalizeSearchText(text){
  return String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
}
function getSearchMatches(query){
  const q=normalizeSearchText(query);
  if(q.length < 2) return [];
  return state.orders.filter(order=> normalizeSearchText(order.customerName).includes(q))
    .sort((a,b)=> normalizeSearchText(a.customerName).localeCompare(normalizeSearchText(b.customerName)) || (a.endDate||'').localeCompare(b.endDate||''))
    .slice(0, 14);
}
function renderSearchSuggestions(){
  if(!el.searchSuggestions) return;
  const raw = state.searchText || '';
  const q = raw.trim();
  if(q.length < 2){ hideSearchSuggestions(); return; }
  const matches = getSearchMatches(q);
  el.searchSuggestions.innerHTML='';
  if(!matches.length){
    el.searchSuggestions.innerHTML='<div class="search-suggestion-empty">Không thấy khách hàng phù hợp.</div>';
    el.searchSuggestions.classList.remove('hidden');
    return;
  }
  matches.forEach(order=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='search-suggestion';
    const name = escapeHtml(order.customerName || 'Chưa có tên');
    const sub = escapeHtml([order.contractNo || 'Chưa có mã', formatDisplayDate(order.endDate), order.sourceSheet || ''].filter(Boolean).join(' • '));
    btn.innerHTML=`<div class="search-suggestion-title">${name}</div><div class="search-suggestion-sub">${sub}</div>`;
    btn.addEventListener('click', ()=>{
      state.searchText = order.customerName || '';
      if(el.searchInput) el.searchInput.value = order.customerName || '';
      hideSearchSuggestions();
      state.selectedDate = order.endDate || state.selectedDate;
      if(order.endDate){ const d=parseIsoDate(order.endDate); if(d) state.currentDate = new Date(d.getFullYear(), d.getMonth(), 1); }
      renderAll();
      openOrderDetail(order);
    });
    el.searchSuggestions.appendChild(btn);
  });
  el.searchSuggestions.classList.remove('hidden');
}
function hideSearchSuggestions(){ if(el.searchSuggestions){ el.searchSuggestions.classList.add('hidden'); el.searchSuggestions.innerHTML=''; } }
function openDetailSheet(orderId){ const order = state.orders.find(o=>o.id===orderId); if(order) openOrderDetail(order); }

function getFilteredOrders(){ return state.orders.filter(order=>{ const passStatus = state.statusFilter==='ALL' || statusText(order.statusCode)===state.statusFilter; return passStatus; }); }
function getNotesForDay(dateKey){ return state.notes.filter(n=>n.date===dateKey).sort((a,b)=>(a.title||'').localeCompare(b.title||'')); }
function getUpcomingGroups(){
  const start = new Date(); start.setHours(0,0,0,0);
  const groups=[];
  for(let i=0;i<7;i++){
    const d = new Date(start); d.setDate(start.getDate()+i);
    const key = toDateInputValue(d);
    const orders = state.orders.filter(o=>o.endDate===key).sort(sortByDateTime);
    const notes = getNotesForDay(key);
    groups.push({key, orders, notes});
  }
  return groups;
}
function renderUpcomingList(){
  const groups=getUpcomingGroups();
  const totalOrders=groups.reduce((n,g)=>n+g.orders.length,0);
  const totalNotes=groups.reduce((n,g)=>n+g.notes.length,0);
  if(el.upcomingSub) el.upcomingSub.textContent=`${totalOrders} hồ sơ • ${totalNotes} ghi chú`;
  if(!el.upcomingList) return;
  el.upcomingList.innerHTML='';
  const nonEmpty = groups.filter(g=>g.orders.length || g.notes.length);
  if(!nonEmpty.length){
    el.upcomingList.innerHTML='<div class="upcoming-empty">7 ngày tới chưa có hồ sơ đến hạn hoặc ghi chú.</div>';
    return;
  }
  nonEmpty.forEach(group=>{
    const wrap=document.createElement('section'); wrap.className='upcoming-day';
    const heading=document.createElement('div'); heading.className='upcoming-head';
    heading.innerHTML=`<div><strong>${escapeHtml(formatLongDate(group.key))}</strong><span>${group.orders.length} hồ sơ • ${group.notes.length} ghi chú</span></div><button type="button" class="pill-btn small">Mở ngày</button>`;
    heading.querySelector('button').addEventListener('click',()=>{ closeSheets(); state.selectedDate=group.key; const dt=parseIsoDate(group.key); if(dt){ state.currentDate=new Date(dt.getFullYear(), dt.getMonth(), 1); } renderCalendar(); openDaySheet(group.key); });
    wrap.appendChild(heading);
    const items=document.createElement('div'); items.className='upcoming-items';
    group.orders.slice(0,5).forEach(order=>{
      const row=document.createElement('button'); row.type='button'; row.className='upcoming-item';
      row.innerHTML=`<div class="upcoming-item-main"><div class="upcoming-item-title">${escapeHtml(order.customerName||'Chưa có tên')}</div><div class="upcoming-item-sub">${escapeHtml([order.contractNo||'Chưa có mã', order.plate||order.model||'', order.sourceSheet||''].filter(Boolean).join(' • '))}</div></div><span class="order-status-badge ${statusClass(order.statusCode)}">${escapeHtml(statusText(order.statusCode))}</span>`;
      row.addEventListener('click',()=>openDetailSheet(order.id));
      items.appendChild(row);
    });
    if(group.orders.length>5){
      const more=document.createElement('div'); more.className='upcoming-item'; more.innerHTML=`<div class="upcoming-item-main"><div class="upcoming-item-title">+${group.orders.length-5} hồ sơ khác</div><div class="upcoming-item-sub">Bấm Mở ngày để xem toàn bộ</div></div>`; items.appendChild(more);
    }
    group.notes.slice(0,2).forEach(note=>{
      const row=document.createElement('button'); row.type='button'; row.className='upcoming-item';
      row.innerHTML=`<div class="upcoming-item-main"><div class="upcoming-item-title">📝 ${escapeHtml(note.title||'Không tiêu đề')}</div><div class="upcoming-item-sub">${escapeHtml(String(note.content||'').slice(0,90) || 'Không có nội dung')}</div></div>`;
      row.addEventListener('click',()=>openNotesSheet(group.key));
      items.appendChild(row);
    });
    wrap.appendChild(items);
    el.upcomingList.appendChild(wrap);
  });
}
function openUpcomingSheet(){
  if(!el.upcomingSheet){ alert('Không mở được bảng 7 ngày tới.'); return; }
  try {
    renderUpcomingList();
  } catch (error) {
    if(el.upcomingList) el.upcomingList.innerHTML=`<div class="upcoming-empty">Không mở được danh sách 7 ngày tới: ${escapeHtml(error.message || 'Lỗi không xác định')}</div>`;
    if(el.upcomingSub) el.upcomingSub.textContent='Có lỗi khi tải dữ liệu';
  }
  showSheet(el.upcomingSheet);
  el.upcomingSheet.classList.add('upcoming-sheet-open');
  requestAnimationFrame(()=>el.upcomingSheet?.scrollTo?.({top:0}));
}
function openNotesSheet(dateKey){ state.selectedDate=dateKey; state.selectedNoteId=null; el.notesTitle.textContent=`Ghi chú ngày ${formatShortDate(dateKey)}`; el.notesSub.textContent=`${getNotesForDay(dateKey).length} ghi chú`; renderNotesList(); clearNoteEditor(); showSheet(el.notesSheet); }
function renderNotesList(){ const notes=getNotesForDay(state.selectedDate); el.notesList.innerHTML=''; if(!notes.length){ const empty=document.createElement('div'); empty.className='note-item active'; empty.textContent='Chưa có ghi chú'; el.notesList.appendChild(empty); return; } notes.forEach(note=>{ const btn=document.createElement('button'); btn.className='note-item'; if(note.id===state.selectedNoteId) btn.classList.add('active'); btn.innerHTML=`<strong>${escapeHtml(note.title || 'Không tiêu đề')}</strong><span>${escapeHtml((note.content||'').slice(0,80))}</span>`; btn.addEventListener('click',()=>selectNote(note.id)); el.notesList.appendChild(btn); }); }
function selectNote(id){ state.selectedNoteId=id; const note=state.notes.find(n=>n.id===id); el.noteTitleInput.value=note?.title || ''; el.noteContentInput.value=note?.content || ''; renderNotesList(); }
function clearNoteEditor(){ state.selectedNoteId=null; el.noteTitleInput.value=''; el.noteContentInput.value=''; renderNotesList(); }
async function saveCurrentNote(){ const title=el.noteTitleInput.value.trim(); const content=el.noteContentInput.value.trim(); if(!title && !content){ alert('Bạn chưa nhập ghi chú.'); return; } let note; if(state.selectedNoteId){ note=state.notes.find(n=>n.id===state.selectedNoteId); if(!note) state.selectedNoteId=null; }
  if(state.selectedNoteId){ const idx=state.notes.findIndex(n=>n.id===state.selectedNoteId); state.notes[idx]=normalizeNote({...state.notes[idx], title, content, updatedAt:new Date().toISOString()}); unmarkNoteDeleted(state.notes[idx].id); }
  else { const created=normalizeNote({id:generateId(), date:state.selectedDate, title, content, updatedAt:new Date().toISOString()}); state.notes.push(created); unmarkNoteDeleted(created.id); }
  await persistLocalData(); renderAll(); renderNotesList(); el.notesSub.textContent=`${getNotesForDay(state.selectedDate).length} ghi chú`;
  try{ if(hasBackend()){ const pushedNotes = await pushNotesOnly(); state.notes = pushedNotes; await persistLocalData(); setSyncState('online','Đã lưu ghi chú lên Google Sheets.'); } }catch(error){ setSyncState('error',error.message||'Lưu ghi chú lên Google Sheets thất bại.'); alert(error.message||'Lưu ghi chú lên Google Sheets thất bại.'); return; }
  alert('Đã lưu ghi chú.'); }
async function deleteCurrentNote(){
  if(!state.selectedNoteId){ closeSheets(); return; }
  if(!confirm('Xóa ghi chú này?')) return;

  const deletedId = state.selectedNoteId;
  const deletedNote = state.notes.find(n=>n.id===deletedId);
  const previousNotes = [...state.notes];
  state.notes = state.notes.filter(n=>n.id!==deletedId);
  markNoteDeleted(deletedId, deletedNote?.updatedAt || new Date().toISOString());
  state.selectedNoteId = null;
  await persistLocalData();
  renderAll();
  renderNotesList();
  el.noteTitleInput.value='';
  el.noteContentInput.value='';
  el.notesSub.textContent=`${getNotesForDay(state.selectedDate).length} ghi chú`;

  try{
    if(hasBackend()){
      const res = await apiPost('deleteNotes',{ids:[deletedId]});
      if(!res.ok) throw new Error(res.error||'Xóa ghi chú trên Google Sheets thất bại.');
      setSyncState('online','Đã xóa ghi chú trên Google Sheets.');
    }
  }catch(error){
    state.notes = previousNotes;
    state.selectedNoteId = deletedId;
    unmarkNoteDeleted(deletedId);
    await persistLocalData();
    renderAll();
    renderNotesList();
    setSyncState('error',error.message||'Xóa ghi chú trên Google Sheets thất bại.');
    alert(error.message||'Xóa ghi chú trên Google Sheets thất bại.');
  }
}

function goToDayPrompt(){
  const raw = prompt('Nhập ngày cần mở theo dạng dd/mm/yyyy. Ví dụ: 14/03/2026');
  if(raw===null) return;
  const input = String(raw).trim();
  const match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(!match){ alert('Bạn cần nhập đúng định dạng dd/mm/yyyy.'); return; }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if(date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day){
    alert('Ngày không hợp lệ.');
    return;
  }
  const key = toDateInputValue(date);
  state.currentDate = new Date(year, month - 1, 1);
  state.selectedDate = key;
  renderAll();
  openDaySheet(key);
}

function switchView(view){ state.currentView=view; const isCal=view==='calendar'; el.calendarView.classList.toggle('hidden',!isCal); el.agendaView.classList.toggle('hidden',isCal); el.navCalendarBtn.classList.toggle('active',isCal); el.navAgendaBtn.classList.toggle('active',!isCal); }
function changeMonth(delta){ state.currentDate=new Date(state.currentDate.getFullYear(), state.currentDate.getMonth()+delta, 1); renderCalendar(); renderStats(); }
function goToday(){ const now=new Date(); state.currentDate=new Date(now.getFullYear(), now.getMonth(), 1); state.selectedDate=toDateInputValue(now); renderAll(); openDaySheet(state.selectedDate); }
function countBySource(orders){ return orders.reduce((acc,o)=>{ const k=o.sourceSheet||'Khác'; acc[k]=(acc[k]||0)+1; return acc; },{}); }
function aggregateDayStatus(dayOrders){ if(dayOrders.some(o=>o.statusCode==='x')) return 'x'; if(dayOrders.some(o=>o.statusCode==='y')) return 'y'; if(dayOrders.some(o=>o.statusCode==='k')) return 'k'; return ''; }
function statusText(code){ return STATUS_TEXT[code || ''] || STATUS_TEXT['']; }
function statusClass(code){ return STATUS_CLASS[code || ''] || STATUS_CLASS['']; }
function nextStatusCode(code){ const idx=STATUS_CODES.indexOf(code || ''); return STATUS_CODES[(idx+1)%STATUS_CODES.length]; }
function sortByDateTime(a,b){ return (`${a.endDate||''} ${a.customerName||''} ${a.contractNo||''}`).localeCompare(`${b.endDate||''} ${b.customerName||''} ${b.contractNo||''}`); }
function shortName(name){ const words=String(name||'').trim().split(/\s+/).filter(Boolean); if(!words.length) return ''; if(words.length===1) return words[0].slice(0,10); return (words.slice(0,-1).map(w=>w[0].toUpperCase()+'.').join('') + words[words.length-1]).slice(0,14); }
function displayBadgeCode(order){
  const source = String(order.sourceSheet || '').toUpperCase();
  const raw = String(order.policyType || order.category || '').trim();
  const normalized = raw.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
  const compact = normalized.replace(/[^A-Z0-9]/g,'');

  if (source.includes('OTO') || normalized.includes('OTO') || normalized.includes('O TO')) return 'OTO';
  if (/\bBVP\b/.test(normalized) || compact === 'BVP') return 'BVP';
  if (/\bBVL\b/.test(normalized) || compact === 'BVL') return 'BVL';
  if (/\bCPM\b/.test(normalized) || compact === 'CPM') return 'CPM';

  if (!raw) return '';
  if (compact && compact.length <= 4) return compact;

  const words = raw.split(/[^\p{L}0-9]+/u).filter(Boolean);
  if (!words.length) return '';
  if (words[0].length <= 4) return words[0].toUpperCase();
  return words.slice(0, 2).map(w => w[0]).join('').toUpperCase().slice(0, 4);
}
function showSheet(target){ el.sheetBackdrop.classList.remove('hidden'); [el.daySheet,el.detailSheet,el.settingsSheet,el.notesSheet,el.upcomingSheet].forEach(s=>s && s.classList.toggle('hidden', s!==target)); }
function closeSheets(){ el.sheetBackdrop.classList.add('hidden'); [el.daySheet,el.detailSheet,el.settingsSheet,el.notesSheet,el.upcomingSheet].forEach(s=>{ if(s){ s.classList.add('hidden'); s.classList.remove('upcoming-sheet-open'); } }); }
function parseIsoDate(value){
  if(!value) return null;
  if(value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const s=String(value).trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
  if(/^\d{2}\/\d{2}\/\d{4}$/.test(s)){ const [d,m,y]=s.split('/').map(Number); return new Date(y,m-1,d); }
  const dt=new Date(s);
  return Number.isNaN(dt.getTime()) ? null : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}
function normalizeDateValue(value){
  const d=parseIsoDate(value);
  return d ? toDateInputValue(d) : '';
}
function formatDisplayDate(value){
  const d=parseIsoDate(value);
  return d ? new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d) : '';
}
function formatLongDate(value){ const d = parseIsoDate(value) || (value instanceof Date ? value : null); return d ? new Intl.DateTimeFormat('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(d) : ''; }
function formatShortDate(dateKey){ const d=parseIsoDate(dateKey); return d ? new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d) : ''; }
function toDateInputValue(date){ const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,'0'), d=String(date.getDate()).padStart(2,'0'); return `${y}-${m}-${d}`; }
function escapeHtml(str){ return String(str||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }
function generateId(){ if(window.crypto?.randomUUID) return window.crypto.randomUUID(); return 'id-'+Math.random().toString(36).slice(2)+Date.now().toString(36); }

function registerServiceWorker(){ if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{})); } }
