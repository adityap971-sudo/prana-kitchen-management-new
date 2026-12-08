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

function authNotice(message,type='info'){
 const el=$('#auth-message');if(!el)return;el.textContent=message;el.className='auth-message show '+type;
}
function login(){
 app.innerHTML=\`<main class="auth-shell"><section class="auth-card"><div class="brand-mark">P</div><p class="eyebrow">PRANA KITCHEN</p><h1>Management System</h1><p class="muted">Satu tempat untuk mengelola operasional kitchen.</p>
 <div class="auth-switch"><button type="button" class="active" id="show-login">Masuk</button><button type="button" id="show-register">Buat akun</button></div>
 <div id="auth-message" class="auth-message" aria-live="polite"></div>
 <form id="login-form" class="form-stack"><label>Email<input name="email" type="email" autocomplete="username" required placeholder="nama@perusahaan.com"></label><label>Password<input name="password" type="password" autocomplete="current-password" required placeholder="Masukkan password"></label><button class="btn btn-primary" type="submit">Masuk ke dashboard</button><button class="link-btn" type="button" id="forgot">Lupa password?</button></form>
 <form id="register-form" class="form-stack" hidden><label>Nama lengkap<input name="full_name" type="text" autocomplete="name" maxlength="120" required placeholder="Nama sesuai data staff"></label><label>Email kerja<input name="email" type="email" autocomplete="email" required placeholder="nama@perusahaan.com"></label><label>Password<input name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="Minimal 8 karakter"></label><label>Konfirmasi password<input name="password_confirm" type="password" autocomplete="new-password" minlength="8" required placeholder="Ulangi password"></label><button class="btn btn-primary" type="submit">Buat akun staff</button><p class="auth-hint">Akun baru otomatis mendapat akses Cook Helper. Admin atau Manager dapat menyesuaikan role setelah akun dibuat.</p></form>
 <p class="auth-foot">Gunakan email kerja yang valid. Jika konfirmasi email aktif, verifikasi email sebelum login.</p></section></main><div id="toast" class="toast"></div>\`;
 const loginForm=$('#login-form'),registerForm=$('#register-form');
 const show=(mode)=>{const registering=mode==='register';loginForm.hidden=registering;registerForm.hidden=!registering;$('#show-login').classList.toggle('active',!registering);$('#show-register').classList.toggle('active',registering);$('#auth-message').className='auth-message';$('#auth-message').textContent='';};
 $('#show-login').addEventListener('click',()=>show('login'));$('#show-register').addEventListener('click',()=>show('register'));
 loginForm.addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Memeriksa akun...';
  const {error}=await supabase.auth.signInWithPassword({email:String(f.get('email')).trim().toLowerCase(),password:String(f.get('password'))});
  if(error){const message=/invalid login credentials/i.test(error.message)?'Email atau password tidak benar.':/email not confirmed/i.test(error.message)?'Email belum diverifikasi. Periksa kotak masuk email.':error.message;authNotice(message,'error');b.disabled=false;b.textContent='Masuk ke dashboard';}
 });
 registerForm.addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),name=String(f.get('full_name')).trim(),email=String(f.get('email')).trim().toLowerCase(),password=String(f.get('password')),confirmPassword=String(f.get('password_confirm'));
  if(password!==confirmPassword)return authNotice('Konfirmasi password tidak sama.','error');
  if(password.length<8)return authNotice('Password minimal 8 karakter.','error');
  const b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Membuat akun...';
  const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:location.origin}});
  if(error){authNotice(error.message,'error');b.disabled=false;b.textContent='Buat akun staff';return;}
  if(data.session){authNotice('Akun berhasil dibuat. Membuka dashboard...','success');}
  else{show('login');authNotice('Permintaan pembuatan akun berhasil. Periksa email untuk verifikasi sebelum login. Jika email tidak masuk, periksa folder Spam.','success');}
  b.disabled=false;b.textContent='Buat akun staff';e.currentTarget.reset();
 });
 $('#forgot').addEventListener('click',async()=>{
  const email=$('[name=email]',loginForm).value.trim().toLowerCase();if(!email)return authNotice('Masukkan email terlebih dahulu.','error');
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
  authNotice(error?error.message:'Jika email terdaftar, tautan untuk membuat password baru akan dikirim. Periksa kotak masuk dan Spam.',error?'error':'success');
 });
}
function passwordRecovery(){
 app.innerHTML=\`<main class="auth-shell"><section class="auth-card"><div class="brand-mark">P</div><p class="eyebrow">ACCOUNT SECURITY</p><h1>Buat password baru</h1><p class="muted">Masukkan password baru untuk akun Prana Kitchen.</p><div id="auth-message" class="auth-message" aria-live="polite"></div><form id="recovery-form" class="form-stack"><label>Password baru<input name="password" type="password" minlength="8" autocomplete="new-password" required placeholder="Minimal 8 karakter"></label><label>Konfirmasi password<input name="confirm" type="password" minlength="8" autocomplete="new-password" required placeholder="Ulangi password"></label><button class="btn btn-primary" type="submit">Simpan password baru</button></form></section></main><div id="toast" class="toast"></div>\`;
 $('#recovery-form').addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),password=String(f.get('password')),confirm=String(f.get('confirm')),b=$('button[type=submit]',e.currentTarget);
  if(password!==confirm)return authNotice('Konfirmasi password tidak sama.','error');
  if(password.length<8)return authNotice('Password minimal 8 karakter.','error');
  b.disabled=true;b.textContent='Memperbarui...';
  const {error}=await supabase.auth.updateUser({password});
  if(error){authNotice(error.message,'error');b.disabled=false;b.textContent='Simpan password baru';return;}
  await supabase.auth.signOut();login();authNotice('Password berhasil diperbarui. Silakan login menggunakan password baru.','success');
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
  if(state.active==='inventory')return await renderInventory(target);
  if(state.active==='suppliers')return await renderSuppliers(target);
  const rows=await fetchEntries(state.active);state.records=rows;renderModule(target,rows);
 }catch(e){
  target.innerHTML='<div class="error-panel"><strong>Data tidak dapat dimuat</strong><p>'+esc(e.message)+'</p><small>Periksa koneksi, login, dan izin Supabase.</small><button class="btn btn-outline" id="retry">Coba lagi</button></div>';
  $('#retry')?.addEventListener('click',renderPage);
 }
}

const INV_CATS=['Protein','Vegetables','Fruits','Dairy','Dry Goods','Frozen','Bakery Ingredients','Condiments & Sauces','Beverages','Packaging','Cleaning Supplies','Other'];
const INV_UNITS=['kg','g','L','ml','pcs','pack','bottle','box','portion','tray','carton'];
async function renderInventory(target){
 const rs=await Promise.all([
  supabase.from('inventory_items').select('*').eq('is_active',true).order('name'),
  supabase.from('inventory_balances').select('*'),
  supabase.from('inventory_storages').select('*').eq('is_active',true).order('name'),
  supabase.from('inventory_categories').select('*').order('category_name'),
  supabase.from('suppliers').select('id,supplier_name').order('supplier_name')
 ]);
 const bad=rs.find(x=>x.error);if(bad)throw bad.error;
 const items=rs[0].data||[],balances=rs[1].data||[],storages=rs[2].data||[],categories=rs[3].data||[],suppliers=rs[4].data||[];
 const sm=Object.fromEntries(storages.map(s=>[s.id,s.name]));
 const rows=items.filter(i=>(i.name+' '+i.category+' '+i.supplier).toLowerCase().includes(state.search.toLowerCase()));
 const low=items.filter(i=>balances.some(b=>b.item_id===i.id&&Number(b.qty_on_hand)<=Number(b.minimum_qty))).length;
 const val=items.reduce((n,i)=>n+balances.filter(b=>b.item_id===i.id).reduce((a,b)=>a+Number(b.qty_on_hand)*Number(i.unit_cost),0),0);
 let h='<div class="module-intro"><div><p class="eyebrow">STOCK CONTROL</p><h1>Inventory</h1><p class="muted">Master bahan, saldo per storage, stock movement dan stock card</p></div><button class="btn btn-primary" id="inv-add">＋ Tambah inventory</button></div>';
 h+='<div class="stats-grid"><article class="stat-card"><div class="stat-top"><span>Total item aktif</span><b>▦</b></div><strong>'+items.length+'</strong><small>Master inventory</small></article><article class="stat-card"><div class="stat-top"><span>Low stock</span><b>⚑</b></div><strong>'+low+'</strong><small>Perlu diperiksa</small></article><article class="stat-card"><div class="stat-top"><span>Nilai stok</span><b>Rp</b></div><strong>'+money(val)+'</strong><small>Estimasi nilai saldo</small></article><article class="stat-card"><div class="stat-top"><span>Storage aktif</span><b>⌂</b></div><strong>'+storages.length+'</strong><small>Lokasi penyimpanan</small></article></div>';
 h+='<div class="toolbar"><div class="search-box"><span>⌕</span><input id="inv-search" placeholder="Cari inventory..." value="'+esc(state.search)+'"></div><div class="toolbar-actions"><button class="btn btn-outline" id="inv-export">↓ Export CSV</button><button class="btn btn-outline" id="inv-refresh">↻ Refresh</button></div></div><div class="table-wrap"><table><thead><tr><th>Nama bahan</th><th>Kategori</th><th>Saldo storage</th><th>Total</th><th>Unit cost</th><th>Supplier</th><th>Aksi</th></tr></thead><tbody>';
 if(!rows.length)h+='<tr><td colspan="7"><div class="empty-state"><strong>Belum ada inventory</strong><small>Tambahkan item untuk mulai mencatat stok.</small></div></td></tr>';
 rows.forEach(i=>{const bs=balances.filter(b=>b.item_id===i.id),qty=bs.reduce((n,b)=>n+Number(b.qty_on_hand),0);const breakdown=bs.map(b=>'<span><b>'+esc(sm[b.storage_id]||'Storage')+':</b> '+Number(b.qty_on_hand).toLocaleString('id-ID')+' '+esc(i.unit)+(Number(b.qty_on_hand)<=Number(b.minimum_qty)?' <em class="low-stock">Low</em>':'')+'</span>').join('');h+='<tr><td><strong>'+esc(i.name)+'</strong><small class="row-id">Min. '+Number(i.default_minimum_qty||0)+' '+esc(i.unit)+'/storage</small></td><td>'+esc(i.category)+'</td><td><div class="detail-stack">'+breakdown+'</div></td><td><strong>'+qty.toLocaleString('id-ID')+' '+esc(i.unit)+'</strong></td><td>'+money(i.unit_cost)+'</td><td>'+esc(i.supplier||'-')+'</td><td><div class="row-actions"><button class="icon-btn" title="Edit" data-inv-edit="'+i.id+'">✎</button><button class="icon-btn" title="Stock In / Out" data-inv-move="'+i.id+'">⇅</button><button class="icon-btn" title="Stock Card" data-inv-card="'+i.id+'">▤</button></div></td></tr>';});
 h+='</tbody></table></div><p class="table-foot">Data terhubung ke inventory_items, inventory_balances, inventory_storages, dan inventory_movements.</p>';target.innerHTML=h;
 $('#inv-add').addEventListener('click',()=>inventoryEditor(null,categories,storages,suppliers));
 $('#inv-refresh').addEventListener('click',renderPage);
 $('#inv-search').addEventListener('input',e=>{state.search=e.target.value;renderInventory(target).then(()=>{const input=$('#inv-search');if(input){input.focus();input.setSelectionRange(state.search.length,state.search.length);}});});
 $('#inv-export').addEventListener('click',()=>{const a=[['name','category','unit','storage','qty','minimum','unit_cost','supplier']];items.forEach(i=>balances.filter(b=>b.item_id===i.id).forEach(b=>a.push([i.name,i.category,i.unit,sm[b.storage_id]||'',b.qty_on_hand,b.minimum_qty,i.unit_cost,i.supplier])));downloadCsv(a,'prana-inventory-'+today()+'.csv');});
 target.querySelectorAll('[data-inv-edit]').forEach(b=>b.addEventListener('click',()=>inventoryEditor(items.find(i=>i.id===b.dataset.invEdit),categories,storages,suppliers)));
 target.querySelectorAll('[data-inv-move]').forEach(b=>b.addEventListener('click',()=>inventoryMovement(items.find(i=>i.id===b.dataset.invMove),storages)));
 target.querySelectorAll('[data-inv-card]').forEach(b=>b.addEventListener('click',()=>inventoryCard(items.find(i=>i.id===b.dataset.invCard),storages)));
}
function downloadCsv(rows,name){const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
function inventoryEditor(record,categories,storages,suppliers){
 const cats=(categories.length?categories.map(c=>c.category_name):INV_CATS),catOpts=cats.map(v=>'<option '+(record&&record.category===v?'selected':'')+'>'+esc(v)+'</option>').join('');
 const unitOpts=INV_UNITS.map(v=>'<option '+(record&&record.unit===v?'selected':'')+'>'+v+'</option>').join('');
 const supOpts='<option value="">Tidak ada / belum dipilih</option>'+suppliers.map(s=>'<option value="'+esc(s.supplier_name)+'" '+(record&&record.supplier===s.supplier_name?'selected':'')+'>'+esc(s.supplier_name)+'</option>').join('');
 const storageOpts=storages.map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join('');
 let h='<div class="modal-backdrop" id="inv-backdrop"><section class="modal-card"><div class="modal-head"><div><p class="eyebrow">'+(record?'UPDATE ITEM':'NEW RECORD')+'</p><h3>'+(record?'Edit Inventory':'Tambah Inventory')+'</h3></div><button class="icon-btn" id="inv-close">×</button></div><form id="inv-form" class="editor-form"><div class="field-grid"><label class="wide">Nama / Judul<input name="name" required maxlength="160" value="'+esc(record?record.name:'')+'" placeholder="Contoh: Chicken Breast"></label><label>Kategori<select name="category" required><option value="">Pilih kategori</option>'+catOpts+'</select></label><label>Satuan<select name="unit" required><option value="">Pilih satuan</option>'+unitOpts+'</select></label><label>Harga per satuan (Rp)<input name="unit_cost" type="number" min="0" step="any" required value="'+(record?record.unit_cost:0)+'"></label><label>Minimum stok per storage<input name="minimum_qty" type="number" min="0" step="any" required value="'+(record?record.default_minimum_qty:0)+'"></label><label class="wide">Supplier<select name="supplier">'+supOpts+'</select><small class="field-hint">'+(suppliers.length?'Supplier dipilih dari database.':'Belum ada supplier. Tambahkan data melalui menu Suppliers.')+'</small></label>';
 if(!record)h+='<label>Storage awal<select name="storage_id" required><option value="">Pilih storage</option>'+storageOpts+'</select></label><label>Stok awal<input name="opening_qty" type="number" min="0" step="any" value="0" required></label>';
 h+='</div><div class="modal-actions"><button type="button" class="btn btn-outline" id="inv-cancel">Batal</button><button class="btn btn-primary" type="submit">Simpan data</button></div></form></section></div>';$('#modal-root').innerHTML=h;
 const close=()=>$('#modal-root').innerHTML='';$('#inv-close').addEventListener('click',close);$('#inv-cancel').addEventListener('click',close);$('#inv-backdrop').addEventListener('click',e=>{if(e.target.id==='inv-backdrop')close();});
 $('#inv-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Menyimpan...';const p={name:String(f.get('name')).trim(),category:String(f.get('category')),unit:String(f.get('unit')),unit_cost:Number(f.get('unit_cost')||0),default_minimum_qty:Number(f.get('minimum_qty')||0),supplier:String(f.get('supplier')||''),updated_at:new Date().toISOString()};let r=record?await supabase.from('inventory_items').update(p).eq('id',record.id).select('id').maybeSingle():await supabase.from('inventory_items').insert({...p,created_by:state.user.id}).select('id').single();if(r.error){toast(r.error.message,'error');b.disabled=false;b.textContent='Simpan data';return;}const id=record?record.id:r.data.id;const mr=await supabase.from('inventory_balances').update({minimum_qty:p.default_minimum_qty,updated_at:new Date().toISOString()}).eq('item_id',id);if(mr.error){toast('Item tersimpan, tetapi minimum stok gagal diperbarui: '+mr.error.message,'error');}if(!record&&Number(f.get('opening_qty')||0)>0){const mv=await supabase.from('inventory_movements').insert({item_id:id,storage_id:String(f.get('storage_id')),movement_type:'IN',quantity:Number(f.get('opening_qty')),unit_cost:p.unit_cost,reference_no:'OPENING-'+Date.now(),reason:'Opening stock',notes:'Stok awal',created_by:state.user.id});if(mv.error){toast('Item dibuat, tetapi stok awal gagal dicatat: '+mv.error.message,'error');b.disabled=false;return;}}close();toast(record?'Inventory diperbarui.':'Inventory ditambahkan.','success');state.search='';await renderPage();});
}
function inventoryMovement(item,storages){
 const opts=storages.map(s=>'<option value="'+s.id+'">'+esc(s.name)+'</option>').join('');
 $('#modal-root').innerHTML='<div class="modal-backdrop" id="move-backdrop"><section class="modal-card"><div class="modal-head"><div><p class="eyebrow">STOCK MOVEMENT</p><h3>Stock In / Out — '+esc(item.name)+'</h3></div><button class="icon-btn" id="move-close">×</button></div><form id="move-form" class="editor-form"><div class="field-grid"><label>Jenis<select name="movement_type"><option value="IN">Stock In / Penerimaan</option><option value="OUT">Stock Out / Pemakaian</option></select></label><label>Storage<select name="storage_id" required>'+opts+'</select></label><label>Jumlah ('+esc(item.unit)+')<input name="quantity" type="number" min="0.0001" step="any" required></label><label>Harga per satuan (Rp)<input name="unit_cost" type="number" min="0" step="any" value="'+Number(item.unit_cost||0)+'"></label><label>Referensi<input name="reference_no"></label><label>Alasan<input name="reason" required placeholder="Pembelian / Kitchen production"></label><label class="wide">Catatan<textarea name="notes" rows="2"></textarea></label></div><div class="modal-actions"><button type="button" class="btn btn-outline" id="move-cancel">Batal</button><button class="btn btn-primary" type="submit">Simpan pergerakan</button></div></form></section></div>';
 const close=()=>$('#modal-root').innerHTML='';$('#move-close').addEventListener('click',close);$('#move-cancel').addEventListener('click',close);
 $('#move-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),b=$('button[type=submit]',e.currentTarget);b.disabled=true;b.textContent='Memproses...';const r=await supabase.from('inventory_movements').insert({item_id:item.id,storage_id:String(f.get('storage_id')),movement_type:String(f.get('movement_type')),quantity:Number(f.get('quantity')),unit_cost:Number(f.get('unit_cost')||0),reference_no:String(f.get('reference_no')||''),reason:String(f.get('reason')),notes:String(f.get('notes')||''),created_by:state.user.id});if(r.error){toast(r.error.message,'error');b.disabled=false;b.textContent='Simpan pergerakan';return;}close();toast('Pergerakan stok tersimpan.','success');await renderPage();});
}
async function inventoryCard(item,storages){
 const r=await supabase.from('inventory_movements').select('*').eq('item_id',item.id).order('created_at',{ascending:false}).limit(200);if(r.error)return toast(r.error.message,'error');const sm=Object.fromEntries(storages.map(s=>[s.id,s.name]));
 let h='<div class="modal-backdrop" id="card-backdrop"><section class="modal-card"><div class="modal-head"><div><p class="eyebrow">INVENTORY HISTORY</p><h3>Stock Card — '+esc(item.name)+'</h3></div><button class="icon-btn" id="card-close">×</button></div><div class="editor-form"><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Storage</th><th>Jenis</th><th>Qty</th><th>Unit Cost</th><th>Referensi</th></tr></thead><tbody>';
 (r.data||[]).forEach(m=>{h+='<tr><td>'+new Date(m.created_at).toLocaleString('id-ID')+'</td><td>'+esc(sm[m.storage_id]||'-')+'</td><td>'+esc(m.movement_type)+'</td><td>'+Number(m.quantity).toLocaleString('id-ID')+' '+esc(item.unit)+'</td><td>'+money(m.unit_cost)+'</td><td>'+esc(m.reference_no||m.reason||'-')+'</td></tr>';});
 if(!(r.data||[]).length)h+='<tr><td colspan="6">Belum ada pergerakan stok.</td></tr>';h+='</tbody></table></div><div class="modal-actions"><button class="btn btn-outline" id="card-done">Tutup</button></div></div></section></div>';$('#modal-root').innerHTML=h;const close=()=>$('#modal-root').innerHTML='';$('#card-close').addEventListener('click',close);$('#card-done').addEventListener('click',close);
}
async function renderSuppliers(target){
 const r=await supabase.from('suppliers').select('*').order('supplier_name');if(r.error)throw r.error;const rows=r.data||[];
 let h='<div class="module-intro"><div><p class="eyebrow">VENDOR DATABASE</p><h1>Suppliers</h1><p class="muted">Supplier terhubung ke pilihan Inventory</p></div><button class="btn btn-primary" id="supplier-add">＋ Tambah supplier</button></div><div class="table-wrap"><table><thead><tr><th>Supplier</th><th>Contact</th><th>Phone / WhatsApp</th><th>Alamat</th><th>Aksi</th></tr></thead><tbody>';
 if(!rows.length)h+='<tr><td colspan="5"><div class="empty-state"><strong>Belum ada supplier</strong><small>Tambahkan pemasok agar muncul di dropdown Inventory.</small></div></td></tr>';
 rows.forEach(s=>{h+='<tr><td><strong>'+esc(s.supplier_name)+'</strong></td><td>'+esc(s.contact_person||'-')+'</td><td>'+esc(s.phone||s.whatsapp||'-')+'</td><td>'+esc(s.address||'-')+'</td><td><button class="icon-btn" data-supplier-edit="'+s.id+'">✎</button></td></tr>';});
 h+='</tbody></table></div><p class="table-foot">'+rows.length+' supplier tersimpan.</p>';target.innerHTML=h;$('#supplier-add').addEventListener('click',()=>supplierEditor(null));target.querySelectorAll('[data-supplier-edit]').forEach(b=>b.addEventListener('click',()=>supplierEditor(rows.find(s=>s.id===b.dataset.supplierEdit))));
}
function supplierEditor(s){
 $('#modal-root').innerHTML='<div class="modal-backdrop" id="supplier-backdrop"><section class="modal-card"><div class="modal-head"><h3>'+(s?'Edit Supplier':'Tambah Supplier')+'</h3><button class="icon-btn" id="supplier-close">×</button></div><form id="supplier-form" class="editor-form"><div class="field-grid"><label class="wide">Nama supplier<input name="supplier_name" required value="'+esc(s?s.supplier_name:'')+'"></label><label>Nama kontak<input name="contact_person" value="'+esc(s?s.contact_person||'':'')+'"></label><label>Telepon<input name="phone" value="'+esc(s?s.phone||'':'')+'"></label><label>WhatsApp<input name="whatsapp" value="'+esc(s?s.whatsapp||'':'')+'"></label><label class="wide">Alamat<textarea name="address">'+esc(s?s.address||'':'')+'</textarea></label><label class="wide">Catatan<textarea name="notes">'+esc(s?s.notes||'':'')+'</textarea></label></div><div class="modal-actions"><button type="button" class="btn btn-outline" id="supplier-cancel">Batal</button><button class="btn btn-primary" type="submit">Simpan supplier</button></div></form></section></div>';
 const close=()=>$('#modal-root').innerHTML='';$('#supplier-close').addEventListener('click',close);$('#supplier-cancel').addEventListener('click',close);
 $('#supplier-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),p={supplier_name:String(f.get('supplier_name')).trim(),contact_person:String(f.get('contact_person')||''),phone:String(f.get('phone')||''),whatsapp:String(f.get('whatsapp')||''),address:String(f.get('address')||''),notes:String(f.get('notes')||'')};const r=s?await supabase.from('suppliers').update(p).eq('id',s.id):await supabase.from('suppliers').insert(p);if(r.error)return toast(r.error.message,'error');close();toast('Supplier tersimpan.','success');await renderPage();});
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
  app.innerHTML=\`<main class="setup-shell"><section class="setup-card"><div class="brand-mark">P</div><p class="eyebrow">PRANA KITCHEN</p><h1>Supabase belum dikonfigurasi</h1><p>Tambahkan environment variables di Vercel Project Settings → Environment Variables, lalu deploy ulang.</p><code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code><p class="muted">Gunakan publishable key. Jangan gunakan secret/service_role key.</p></section></main>\`;return;
 }
 app.innerHTML=loading('Menghubungkan ke Prana Kitchen...');
 let handlingSession=false;
 const enter=async(user)=>{
  if(handlingSession)return;handlingSession=true;state.user=user;
  try{await loadProfile();shell();}
  catch(e){state.profile=null;await supabase.auth.signOut();login();authNotice(e.message,'error');}
  finally{handlingSession=false;}
 };
 supabase.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){state.user=session?.user||null;state.profile=null;setTimeout(passwordRecovery,0);return;}
  if(event==='SIGNED_OUT'){state.user=null;state.profile=null;login();return;}
  if(event==='SIGNED_IN'&&session?.user){setTimeout(()=>enter(session.user),0);}
 });
 const {data,error}=await supabase.auth.getSession();
 if(error){app.innerHTML='<main class="auth-shell"><section class="auth-card"><h1>Gagal memeriksa sesi</h1><p>'+esc(error.message)+'</p><button class="btn btn-primary" onclick="location.reload()">Coba lagi</button></section></main>';return;}
 if(data.session?.user)await enter(data.session.user);else login();
}
start();
