import './style.css';
import { supabase, configReady } from './supabase.js';

const MODULES = [
  ['dashboard','Dashboard','⌂','Ringkasan operasional'],
  ['inventory','Inventory','▦','Bahan, stok, dan pergerakan'],
  ['recipes','Recipes & HPP','♨','Resep dan food costing'],
  ['suppliers','Suppliers','♧','Database pemasok'],
  ['purchasing','Purchasing','⇧','Permintaan dan pembelian'],
  ['staff','Staff','♙','Data karyawan'],
  ['attendance','Attendance','◷','Kehadiran dan jam kerja'],
  ['checklists','Daily Checklist','☑','Checklist operasional'],
  ['waste','Waste / Spoiled','♲','Laporan bahan terbuang'],
  ['qc','Quality Control','✓','Kontrol kualitas'],
  ['sop','SOP','▤','Standar operasional'],
  ['training','Training','✧','Materi dan evaluasi'],
  ['kpi','KPI','◈','Penilaian performa'],
  ['pos','Sales / POS','▣','Laporan penjualan']
].map(([id,label,icon,description])=>({id,label,icon,description}));

const FIELDS = {
 inventory:[['category','Kategori'],['unit','Satuan'],['quantity','Jumlah stok','number'],['minimum_stock','Minimum stok','number'],['unit_cost','Harga per satuan (Rp)','number'],['storage','Lokasi penyimpanan','select:Chiller,Dry Storage,Freezer,Main Kitchen'],['supplier','Supplier'],['notes','Catatan','textarea']],
 recipes:[['category','Kategori menu'],['yield','Yield / porsi','number'],['selling_price','Harga jual (Rp)','number'],['ingredient_cost','Total HPP (Rp)','number'],['target_food_cost','Target food cost (%)','number'],['ingredients','Bahan dan takaran','textarea'],['instructions','Metode pembuatan','textarea']],
 suppliers:[['contact_person','Nama kontak'],['phone','Nomor telepon','tel'],['whatsapp','WhatsApp','tel'],['address','Alamat','textarea'],['category','Kategori bahan'],['notes','Catatan','textarea']],
 purchasing:[['supplier','Supplier'],['items','Daftar barang dan jumlah','textarea'],['total','Total pembelian (Rp)','number'],['order_date','Tanggal order','date'],['delivery_date','Tanggal diterima','date'],['status','Status','select:Draft,Requested,Approved,Ordered,Received,Cancelled'],['notes','Catatan','textarea']],
 staff:[['employee_code','Kode karyawan'],['position','Posisi'],['department','Departemen'],['phone','Nomor telepon','tel'],['hire_date','Tanggal masuk','date'],['status','Status','select:Active,Inactive,Resigned']],
 attendance:[['employee','Nama staff'],['attendance_date','Tanggal','date'],['clock_in','Jam masuk','time'],['clock_out','Jam pulang','time'],['status','Status','select:Present,Late,Absent,Day off,Sick,Leave'],['notes','Catatan','textarea']],
 checklists:[['department','Departemen'],['checklist_date','Tanggal','date'],['shift','Shift','select:Opening,Mid shift,Closing'],['items','Daftar checklist','textarea'],['status','Status','select:Pending,Completed,Issue'],['notes','Catatan','textarea']],
 waste:[['item','Nama bahan / produk'],['quantity','Jumlah','number'],['unit','Satuan'],['reason','Alasan','select:Expired,Overproduction,Preparation error,Quality issue,Damage,Other'],['estimated_cost','Estimasi kerugian (Rp)','number'],['reported_by','Dilaporkan oleh'],['report_date','Tanggal','date'],['notes','Catatan','textarea']],
 qc:[['product','Nama produk'],['batch','Batch / waktu produksi'],['temperature','Suhu (°C)','number'],['appearance','Penampilan','select:Pass,Fail'],['taste','Rasa','select:Pass,Fail'],['texture','Tekstur','select:Pass,Fail'],['action','Tindakan koreksi','textarea'],['checked_by','Diperiksa oleh']],
 sop:[['department','Departemen'],['version','Versi SOP'],['steps','Prosedur / langkah kerja','textarea'],['owner','Penanggung jawab'],['review_date','Tanggal review','date']],
 training:[['topic','Topik training'],['trainer','Trainer'],['trainee','Peserta'],['training_date','Tanggal','date'],['score','Nilai','number'],['notes','Catatan','textarea']],
 kpi:[['employee','Nama staff'],['evaluation_date','Tanggal evaluasi','date'],['attendance_score','Attendance (0-100)','number'],['performance_score','Performance (0-100)','number'],['discipline_score','Discipline (0-100)','number'],['teamwork_score','Teamwork (0-100)','number'],['notes','Catatan evaluasi','textarea']],
 pos:[['sales_date','Tanggal penjualan','date'],['gross_sales','Gross sales (Rp)','number'],['discount','Diskon (Rp)','number'],['net_sales','Net sales (Rp)','number'],['transactions','Jumlah transaksi','number'],['notes','Catatan','textarea']]
};

const state={user:null,profile:null,active:'dashboard',records:[],search:'',busy:false};
const app=document.querySelector('#app');
const $=(s,root=document)=>root.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n||0));
const today=()=>new Date().toISOString().slice(0,10);
const info=id=>MODULES.find(m=>m.id===id)||MODULES[0];
const manager=()=>['owner','admin','manager'].includes(state.profile?.role);

function toast(msg,type='info'){
 const el=$('#toast');if(!el)return;el.textContent=msg;el.className='toast show '+type;
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='toast',3300);
}
function loading(msg='Memuat data...'){return `<div class="loading"><span class="spinner"></span>${esc(msg)}</div>`;}

function login(){
 app.innerHTML=`<main class="auth-shell"><section class="auth-card"><div class="brand-mark">P</div><p class="eyebrow">PRANA KITCHEN</p><h1>Management System</h1><p class="muted">Satu tempat untuk mengelola operasional kitchen.</p>
 <form id="login-form" class="form-stack"><label>Email<input name="email" type="email" autocomplete="username" required placeholder="nama@perusahaan.com"></label><label>Password<input name="password" type="password" autocomplete="current-password" required minlength="6" placeholder="Masukkan password"></label><button class="btn btn-primary" type="submit">Masuk ke dashboard</button><button class="link-btn" type="button" id="forgot">Lupa password?</button></form>
 <p class="auth-foot">Akun dibuat oleh Admin Prana Kitchen. Pendaftaran publik tidak diaktifkan.</p></section></main><div id="toast" class="toast"></div>`;
 $('#login-form').addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Memeriksa akun...';
  const {error}=await supabase.auth.signInWithPassword({email:String(f.get('email')).trim(),password:f.get('password')});
  if(error){toast(error.message,'error');b.disabled=false;b.textContent='Masuk ke dashboard';}
 });
 $('#forgot').addEventListener('click',async()=>{
  const email=$('[name=email]').value.trim();if(!email)return toast('Masukkan email terlebih dahulu.','error');
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
  toast(error?error.message:'Link reset password dikirim jika email terdaftar.',error?'error':'success');
 });
}
async function loadProfile(){
 const {data,error}=await supabase.from('profiles').select('id,full_name,role').eq('id',state.user.id).maybeSingle();
 if(error)throw error;if(!data)throw new Error('Profil belum ditemukan. Minta Admin membuat profil dan menetapkan role akun ini.');
 state.profile=data;
}
function shell(){
 const name=state.profile?.full_name||state.user?.email||'Prana Team';
 app.innerHTML=`<div class="app-shell"><aside class="sidebar" id="sidebar"><div class="brand"><div class="brand-mark small">P</div><div><strong>PRANA KITCHEN</strong><small>Management System</small></div></div><div class="side-caption">WORKSPACE</div>
 <nav class="nav-list">${MODULES.map(m=>`<button class="nav-item ${state.active===m.id?'active':''}" data-nav="${m.id}"><span class="nav-icon">${m.icon}</span><span>${m.label}</span></button>`).join('')}</nav>
 <div class="sidebar-bottom"><div class="user-mini"><div class="avatar">${esc(name.slice(0,1).toUpperCase())}</div><div><strong>${esc(name)}</strong><small>${esc(state.profile?.role||'staff')}</small></div></div><button id="logout" class="logout-btn">↪ Keluar</button></div></aside>
 <main class="main-area"><header class="topbar"><button class="mobile-menu" id="mobile-menu">☰</button><div><span class="eyebrow">PRANA KITCHEN / OPERATIONS</span><h2 id="page-title">${esc(info(state.active).label)}</h2></div><div class="top-actions"><span class="today-chip">${new Date().toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><div class="avatar top-avatar">${esc(name.slice(0,1).toUpperCase())}</div></div></header><section id="page-content" class="page-content">${loading()}</section></main></div><div id="modal-root"></div><div id="toast" class="toast"></div>`;
 document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.nav)));
 $('#logout').addEventListener('click',()=>supabase.auth.signOut());
 $('#mobile-menu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
 renderPage();
}
async function navigate(id){
 state.active=id;state.search='';document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===id));
 $('#page-title').textContent=info(id).label;$('#sidebar')?.classList.remove('open');await renderPage();
}
async function fetchEntries(module){
 const {data,error}=await supabase.from('prana_entries').select('id,module,title,data,created_by,created_at,updated_at').eq('module',module).order('created_at',{ascending:false}).limit(500);
 if(error)throw error;return data||[];
}
async function renderPage(){
 const target=$('#page-content');if(!target)return;target.innerHTML=loading();
 try{
  if(state.active==='dashboard')return await dashboard(target);
  const rows=await fetchEntries(state.active);state.records=rows;renderModule(target,rows);
 }catch(e){
  target.innerHTML=`<div class="error-panel"><strong>Data tidak dapat dimuat</strong><p>${esc(e.message)}</p><small>Pastikan akun sudah login dan policy RLS Supabase mengizinkan role kamu.</small><button class="btn btn-outline" id="retry">Coba lagi</button></div>`;
  $('#retry')?.addEventListener('click',renderPage);
 }
}
async function dashboard(target){
 const pairs=await Promise.all(MODULES.filter(m=>m.id!=='dashboard').map(async m=>[m.id,await fetchEntries(m.id).catch(()=>[])]));
 const data=Object.fromEntries(pairs),total=pairs.reduce((n,[,r])=>n+r.length,0);
 const low=(data.inventory||[]).filter(r=>Number(r.data?.quantity||0)<=Number(r.data?.minimum_stock||0)).length;
 const waste=(data.waste||[]).reduce((n,r)=>n+Number(r.data?.estimated_cost||0),0);
 const cards=[['Total records',total,'Data operasional tersimpan','▦'],['Inventory alert',low,'Item di bawah minimum stok','⚑'],['Waste recorded',money(waste),'Estimasi kerugian tercatat','♲'],['Staff records',(data.staff||[]).length,'Data staff pada sistem','♙']];
 target.innerHTML=`<div class="welcome-row"><div><p class="eyebrow">OVERVIEW</p><h1>Selamat datang, ${esc(state.profile?.full_name||'Team Prana')} 👋</h1><p class="muted">Pantau aktivitas dan data operasional Prana Kitchen.</p></div><span class="status-pill"><i></i> Database connected</span></div>
 <div class="stats-grid">${cards.map(c=>`<article class="stat-card"><div class="stat-top"><span>${c[0]}</span><b>${c[3]}</b></div><strong>${c[1]}</strong><small>${c[2]}</small></article>`).join('')}</div>
 <div class="section-heading"><div><p class="eyebrow">QUICK ACCESS</p><h3>Modul operasional</h3></div></div><div class="module-grid">${MODULES.filter(m=>m.id!=='dashboard').map(m=>`<button class="module-card" data-open="${m.id}"><span class="module-icon">${m.icon}</span><strong>${m.label}</strong><small>${m.description}</small><span class="module-count">${(data[m.id]||[]).length} records →</span></button>`).join('')}</div>
 <div class="notice"><strong>Hak akses berbasis role</strong><span>Data dan tindakan mengikuti Row Level Security Supabase.</span></div>`;
 target.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.open)));
}
function renderModule(target,rows){
 const m=info(state.active),filtered=rows.filter(r=>(r.title+' '+JSON.stringify(r.data||{})).toLowerCase().includes(state.search.toLowerCase()));
 target.innerHTML=`<div class="module-intro"><div><p class="eyebrow">DATA MANAGEMENT</p><h1>${esc(m.label)}</h1><p class="muted">${esc(m.description)} · ${rows.length} data tersimpan</p></div><button class="btn btn-primary" id="add">＋ Tambah data</button></div>
 <div class="toolbar"><div class="search-box"><span>⌕</span><input id="search" placeholder="Cari data..." value="${esc(state.search)}"></div><div class="toolbar-actions"><button class="btn btn-outline" id="export">↓ Export CSV</button><button class="btn btn-outline" id="refresh">↻ Refresh</button></div></div>
 <div class="table-wrap"><table><thead><tr><th>Nama / Judul</th><th>Detail</th><th>Tanggal dibuat</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${filtered.length?filtered.map(rowHtml).join(''):'<tr><td colspan="5"><div class="empty-state"><span>▤</span><strong>Belum ada data</strong><small>Tambahkan data pertama untuk modul ini.</small></div></td></tr>'}</tbody></table></div><p class="table-foot">Menampilkan ${filtered.length} dari ${rows.length} data · Disimpan di Supabase</p>`;
 $('#add').addEventListener('click',()=>editor());
 $('#refresh').addEventListener('click',renderPage);
 $('#search').addEventListener('input',e=>{state.search=e.target.value;renderModule(target,rows);const i=$('#search');i.focus();i.setSelectionRange(i.value.length,i.value.length);});
 $('#export').addEventListener('click',()=>exportCsv(filtered));
 target.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>editor(rows.find(r=>r.id===b.dataset.edit))));
 target.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>removeEntry(b.dataset.delete)));
}
function rowHtml(r){
 const d=r.data||{},details=Object.entries(d).filter(([,v])=>v!==''&&v!==null&&v!==undefined).slice(0,3).map(([k,v])=>`<span><b>${esc(k.replaceAll('_',' '))}:</b> ${esc(v)}</span>`).join('');
 return `<tr><td><strong>${esc(r.title||'Tanpa judul')}</strong><small class="row-id">ID ${esc(r.id.slice(0,8))}</small></td><td><div class="detail-stack">${details||'<span class="muted">Tidak ada detail tambahan</span>'}</div></td><td>${new Date(r.created_at).toLocaleDateString('id-ID')}</td><td><span class="tag">${esc(d.status||d.employment_status||'Tersimpan')}</span></td><td><div class="row-actions"><button class="icon-btn" title="Edit" data-edit="${esc(r.id)}">✎</button>${manager()?`<button class="icon-btn danger" title="Hapus" data-delete="${esc(r.id)}">×</button>`:''}</div></td></tr>`;
}
function editor(record=null){
 const fields=FIELDS[state.active]||[],d=record?.data||'';
 const fieldHtml=fields.map(([key,label,type='text'])=>{
  const val=d[key]??(type==='date'?today():'');
  if(type==='textarea')return `<label class="wide">${label}<textarea name="${key}" rows="3">${esc(val)}</textarea></label>`;
  if(type.startsWith('select:'))return `<label>${label}<select name="${key}" class="choice-select"><option value="" disabled ${val?'':'selected'}>Pilih ${esc(label.toLowerCase())}</option>${type.slice(7).split(',').map(v=>`<option value="${esc(v)}" ${val===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
  return `<label>${label}<input name="${key}" type="${type}" value="${esc(val)}" ${type==='number'?'step="any"':''}></label>`;
 }).join('');
 $('#modal-root').innerHTML=`<div class="modal-backdrop" id="backdrop"><section class="modal-card"><div class="modal-head"><div><p class="eyebrow">${record?'UPDATE RECORD':'NEW RECORD'}</p><h3>${record?'Edit':'Tambah'} ${esc(info(state.active).label)}</h3></div><button class="icon-btn" id="close">×</button></div><form id="record-form" class="editor-form"><label class="wide">Nama / Judul<input name="title" value="${esc(record?.title||'')}" required maxlength="160" placeholder="Masukkan nama atau judul data"></label><div class="field-grid">${fieldHtml}</div><div class="modal-actions"><button type="button" class="btn btn-outline" id="cancel">Batal</button><button class="btn btn-primary" type="submit">Simpan data</button></div></form></section></div>`;
 const close=()=>$('#modal-root').innerHTML='';
 $('#close').addEventListener('click',close);$('#cancel').addEventListener('click',close);
 $('#backdrop').addEventListener('click',e=>{if(e.target.id==='backdrop')close();});
 $('#record-form').addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),payload={};
  fields.forEach(([key,,type='text'])=>{const v=f.get(key);payload[key]=type==='number'?(v===''?null:Number(v)):(v||'');});
  const b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Menyimpan...';
  const entry={module:state.active,title:String(f.get('title')).trim(),data:payload,updated_at:new Date().toISOString()};
  const result=record?await supabase.from('prana_entries').update(entry).eq('id',record.id).select('id').maybeSingle():await supabase.from('prana_entries').insert({...entry,created_by:state.user.id}).select('id').single();
  if(result.error){toast(result.error.message,'error');b.disabled=false;b.textContent='Simpan data';return;}
  close();toast('Data berhasil disimpan.','success');await renderPage();
 });
}
async function removeEntry(id){
 if(!manager())return toast('Hanya Owner, Admin, atau Manager yang dapat menghapus data.','error');
 if(!confirm('Hapus data ini secara permanen?'))return;
 const {error}=await supabase.from('prana_entries').delete().eq('id',id);
 if(error)return toast(error.message,'error');
 toast('Data berhasil dihapus.','success');await renderPage();
}
function exportCsv(rows){
 const lines=[['title','module','created_at','data'],...rows.map(r=>[r.title,r.module,r.created_at,JSON.stringify(r.data)])];
 const csv=lines.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`prana-${state.active}-${today()}.csv`;a.click();URL.revokeObjectURL(url);
}
async function start(){
 if(!configReady||!supabase){
  app.innerHTML=`<main class="setup-shell"><section class="setup-card"><div class="brand-mark">P</div><p class="eyebrow">PRANA KITCHEN</p><h1>Supabase belum dikonfigurasi</h1><p>Tambahkan environment variables di Vercel Project Settings → Environment Variables, lalu deploy ulang.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code><p class="muted">Gunakan publishable key project Prana Kitchen Standart. Jangan gunakan secret/service_role key.</p></section></main>`;return;
 }
 app.innerHTML=loading('Menghubungkan ke Prana Kitchen...');
 const {data,error}=await supabase.auth.getSession();if(error){app.textContent='Gagal memeriksa sesi: '+error.message;return;}
 state.user=data.session?.user||null;
 if(state.user){try{await loadProfile();shell();}catch(e){await supabase.auth.signOut();login();toast(e.message,'error');}}
 else login();
 supabase.auth.onAuthStateChange((_event,session)=>{
  state.user=session?.user||null;
  if(!state.user){state.profile=null;login();}
  else if(!state.profile)setTimeout(async()=>{try{await loadProfile();shell();}catch(e){toast(e.message,'error');}},0);
 });
}
start();
