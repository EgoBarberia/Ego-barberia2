(() => {
  'use strict';
  const cfg = window.EGO_CONFIG || {};
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(Number(n||0));
  function localDateInputValue(d=new Date()){
    const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
    return `${y}-${m}-${day}`;
  }
  function dateFmt(s){
    if(!s)return '—';
    const d=new Date(s);
    return Number.isNaN(d.getTime())?'—':d.toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short'});
  }
  function dateOnlyFmt(s){
    if(!s)return '—';
    const parts=String(s).slice(0,10).split('-').map(Number);
    if(parts.length!==3||parts.some(Number.isNaN))return dateFmt(s);
    return new Date(parts[0],parts[1]-1,parts[2]).toLocaleDateString('es-CO',{day:'2-digit',month:'long',year:'numeric'});
  }
  function selectedAnchor(prefix){
    const el=$(prefix+'-date');
    if(el?.value){
      const [y,m,d]=el.value.split('-').map(Number);
      return new Date(y,m-1,d,12,0,0,0);
    }
    return new Date();
  }
  const methodName = m => m === 'nequi' ? 'Nequi' : 'Efectivo';
  const serviceName = s => s === 'beard' ? 'Corte + barba' : 'Corte sencillo';
  let session=null, profile=null, team=[], sales=[], payments=[], expenses=[];
  let toastTimer=null;

  function projectBaseUrl(){
    try {
      const u = new URL(String(cfg.SUPABASE_URL || '').trim());
      if (u.protocol !== 'https:') return '';
      u.pathname = ''; u.search = ''; u.hash = '';
      return u.origin;
    } catch { return ''; }
  }
  const baseUrl = projectBaseUrl();
  const apiReady = () => !!(baseUrl && cfg.SUPABASE_ANON_KEY && !String(cfg.SUPABASE_ANON_KEY).includes('PEGA_AQUI'));

  async function request(path, opts={}) {
    if (!apiReady()) throw new Error('Falta configurar la URL y la clave pública de Supabase en config.js.');
    const headers = {
      apikey: cfg.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session?.access_token || cfg.SUPABASE_ANON_KEY}`,
      'Content-Type':'application/json',
      ...(opts.headers||{})
    };
    const r = await fetch(baseUrl + path, {...opts, headers});
    const t = await r.text();
    if (!r.ok) throw new Error(parseError(t));
    return t ? JSON.parse(t) : null;
  }
  const api = (path, opts={}) => request('/rest/v1/' + path, opts);
  async function auth(path, body) {
    const r = await fetch(baseUrl + '/auth/v1/' + path, {
      method:'POST',
      headers:{apikey:cfg.SUPABASE_ANON_KEY,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    const t = await r.text();
    if (!r.ok) throw new Error(parseError(t));
    return JSON.parse(t);
  }
  function parseError(t){try{const j=JSON.parse(t);return j.msg||j.message||j.error_description||j.error||t}catch{return t}}
  function toast(msg){
    const el=$('toast'); if(!el)return;
    el.textContent=msg;el.classList.add('show');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),4200);
  }
  function usernameEmail(u){
    const v=String(u||'').trim().toUpperCase();
    const map={'EGO01':'ego01@ego-barberia.app','01':'01@ego-barberia.app','02':'02@ego-barberia.app','03':'03@ego-barberia.app'};
    return map[v]||`${v.toLowerCase()}@ego-barberia.app`;
  }
  function periodBounds(period, anchor=new Date()){
    const ref=new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate(),0,0,0,0);
    const start=new Date(ref), end=new Date(ref);
    if(period==='today'){end.setDate(end.getDate()+1);return {start,end};}
    if(period==='week'){
      const day=(start.getDay()+6)%7;
      start.setDate(start.getDate()-day);
      end.setTime(start.getTime());end.setDate(end.getDate()+7);
      return {start,end};
    }
    if(period==='month'){
      start.setDate(1);end.setTime(start.getTime());end.setMonth(end.getMonth()+1);
    } else if(period==='quarter'){
      start.setMonth(Math.floor(start.getMonth()/3)*3,1);
      end.setTime(start.getTime());end.setMonth(end.getMonth()+3);
    } else if(period==='semester'){
      start.setMonth(start.getMonth()<6?0:6,1);
      end.setTime(start.getTime());end.setMonth(end.getMonth()+6);
    } else if(period==='year'){
      start.setMonth(0,1);end.setTime(start.getTime());end.setFullYear(end.getFullYear()+1);
    } else {
      start.setDate(1);end.setTime(start.getTime());end.setMonth(end.getMonth()+1);
    }
    return {start,end};
  }
  function inPeriod(row,period,field='created_at',anchor=new Date()){
    const value=new Date(row[field]);
    const {start,end}=periodBounds(period,anchor);
    return value>=start && value<end;
  }
  function periodLabel(period,anchor=new Date()){
    const y=anchor.getFullYear(),m=anchor.getMonth();
    const months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    if(period==='today')return `Hoy · ${anchor.toLocaleDateString('es-CO')}`;
    if(period==='week'){
      const b=periodBounds('week',anchor), last=new Date(b.end);last.setDate(last.getDate()-1);
      return `Semana · ${b.start.toLocaleDateString('es-CO')} al ${last.toLocaleDateString('es-CO')}`;
    }
    if(period==='month')return `${months[m][0].toUpperCase()+months[m].slice(1)} ${y}`;
    if(period==='quarter'){
      const q=Math.floor(m/3), names=[['enero','marzo'],['abril','junio'],['julio','septiembre'],['octubre','diciembre']];
      return `Trimestre ${q+1} · ${names[q][0]} a ${names[q][1]} ${y}`;
    }
    if(period==='semester')return m<6?`Primer semestre · enero a junio ${y}`:`Segundo semestre · julio a diciembre ${y}`;
    if(period==='year')return `Año ${y}`;
    return 'Periodo seleccionado';
  }
  function isAdmin(){return profile?.role==='admin';}
  function splitFor(type){
    const beard=type==='beard';
    if(isAdmin())return {price:beard?50000:35000,barber:beard?50000:35000,shop:0};
    return {price:beard?40000:30000,barber:beard?20000:15000,shop:beard?20000:15000};
  }
  function setMenu(open){
    const sidebar=$('sidebar'),backdrop=$('nav-backdrop'),toggle=$('menu-toggle');
    if(!sidebar||!backdrop||!toggle)return;
    sidebar.classList.toggle('open',open);
    backdrop.classList.toggle('visible',open);
    toggle.setAttribute('aria-expanded',String(open));
    document.body.classList.toggle('menu-open',open);
  }
  function showPage(page){
    document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
    const titles={dashboard:'Resumen','new-sale':'Registrar corte','my-balance':'Mi balance',payments:'Pagos a barbería',expenses:'Gastos',reports:'Estadísticas',team:'Equipo'};
    $('page-title').textContent=titles[page]||'EGO';
    setMenu(false);
    if(page==='dashboard')renderDashboard();
    if(page==='my-balance')renderBalance();
    if(page==='payments')renderPayments();
    if(page==='expenses')renderExpenses();
    if(page==='reports')renderReports();
    if(page==='team')renderTeam();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  async function refresh(){
    const [p,s,pm,e]=await Promise.all([
      api('profiles?select=id,full_name,username,role,commission_rate&order=username.asc'),
      api('sales?select=*&order=created_at.desc&limit=1000'),
      api('payments?select=*&order=created_at.desc&limit=1000'),
      isAdmin()?api('expenses?select=*&order=created_at.desc&limit=1000'):Promise.resolve([])
    ]);
    team=p||[];sales=s||[];payments=pm||[];expenses=e||[];
    profile=team.find(x=>x.id===session.user.id)||profile;
    renderAll();
  }
  function renderAll(){
    const name=profile?.full_name||profile?.username||'Equipo';
    $('welcome-name').textContent=name;$('side-name').textContent=name;$('side-role').textContent=isAdmin()?'Administrador':'Barbero';
    $('avatar').textContent=name[0]?.toUpperCase()||'E';
    $('welcome-sub').textContent=isAdmin()?'Panel general de EGO Barbería.':'Este es el resumen de tu actividad.';
    document.body.classList.toggle('is-admin',isAdmin());
    document.querySelectorAll('.admin-only').forEach(x=>{x.style.display=isAdmin()?(x.classList.contains('nav-item')?'flex':'block'):'none';});
    $('today-label').textContent=new Date().toLocaleDateString('es-CO',{weekday:'short',day:'numeric',month:'short'});
    renderDashboard();renderBalance();renderPayments();
    if(isAdmin()){renderExpenses();renderReports();renderTeam();}
    updatePrice();
  }
  function renderDashboard(){
    const period=$('dashboard-period').value, anchor=selectedAnchor('dashboard');
    $('dashboard-period-label').textContent=periodLabel(period,anchor);
    const mine=sales.filter(x=>(isAdmin()||x.barber_id===session.user.id)&&inPeriod(x,period,'created_at',anchor));
    const total=mine.reduce((a,x)=>a+Number(x.amount),0);
    const commission=mine.reduce((a,x)=>a+Number(x.barber_share),0);
    const shop=mine.reduce((a,x)=>a+Number(x.shop_share),0);
    $('stat-sales').textContent=money(total);$('stat-sales-count').textContent=mine.length+' servicios';
    $('stat-commission').textContent=money(commission);$('stat-shop').textContent=money(shop);
    $('stat-expenses').textContent=money(expenses.filter(x=>inPeriod(x,period,'created_at',anchor)).reduce((a,x)=>a+Number(x.amount),0));
    const rows=sales.filter(x=>isAdmin()||x.barber_id===session.user.id).slice(0,8);
    $('recent-sales').innerHTML=rows.length?rows.map(x=>`<tr><td>${dateFmt(x.created_at)}</td><td>${esc(nameOf(x.barber_id))}</td><td>${serviceName(x.service_type)}</td><td>${methodName(x.payment_method)}</td><td>${money(x.amount)}</td><td class="tag">${money(x.barber_share)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty">Todavía no hay cortes registrados.</td></tr>';
  }
  function renderBalance(){
    const period=$('balance-period').value, anchor=selectedAnchor('balance');
    const mine=sales.filter(x=>x.barber_id===session.user.id&&inPeriod(x,period,'created_at',anchor));
    const minePayments=payments.filter(x=>x.barber_id===session.user.id&&inPeriod(x,period,'created_at',anchor));
    const sum=(arr,key)=>arr.reduce((a,x)=>a+Number(x[key]||0),0);
    const salesTotal=sum(mine,'amount'),commission=sum(mine,'barber_share'),shop=sum(mine,'shop_share'),paid=sum(minePayments,'amount');
    const pending=shop-paid;
    $('bal-count').textContent=mine.length;$('bal-sales').textContent=money(salesTotal);
    $('bal-commission').textContent=money(commission);$('bal-shop').textContent=money(shop);
    $('bal-paid').textContent=money(paid);$('bal-pending').textContent=money(Math.max(0,pending));
    $('bal-pending-note').textContent=pending<0?`Saldo a favor: ${money(Math.abs(pending))}`:'Por entregar a la barbería';
    $('balance-period-label').textContent=periodLabel(period,anchor);
    $('balance-rows').innerHTML=mine.length?mine.map(x=>`
      <tr>
        <td>${dateFmt(x.created_at)}</td>
        <td>${serviceName(x.service_type)}</td>
        <td>${methodName(x.payment_method)}</td>
        <td>${money(x.amount)}</td>
        <td class="tag">${money(x.barber_share)}</td>
        <td>${money(x.shop_share)}</td>
        <td><button type="button" class="btn-delete-sale" data-delete-sale="${esc(x.id)}" aria-label="Eliminar ${serviceName(x.service_type)}">🗑️ Eliminar</button></td>
      </tr>`).join(''):'<tr><td colspan="7" class="empty">No hay servicios en este periodo.</td></tr>';
  }
  async function deleteSale(saleId, button){
    const sale=sales.find(x=>String(x.id)===String(saleId));
    if(!sale || sale.barber_id!==session.user.id){
      toast('No puedes eliminar este servicio.');
      return;
    }
    const confirmed=window.confirm(
      `¿Seguro que deseas eliminar este ${serviceName(sale.service_type)}?\n\n`+
      `Valor: ${money(sale.amount)}\n\nEsta acción no se puede deshacer.`
    );
    if(!confirmed)return;
    button.disabled=true;
    button.textContent='Eliminando…';
    try{
      const result=await api('sales?id=eq.'+encodeURIComponent(saleId),{
        method:'DELETE',
        headers:{Prefer:'return=representation'}
      });
      if(!Array.isArray(result)||result.length===0){
        throw new Error('Supabase no confirmó la eliminación. Verifica los permisos SQL.');
      }
      await refresh();
      toast('Corte eliminado. Los balances se actualizaron.');
    }catch(err){
      toast('No se pudo eliminar el corte: '+err.message);
      button.disabled=false;
      button.textContent='🗑️ Eliminar';
    }
  }
  function renderPayments(){
    const mine=payments.filter(x=>isAdmin()||x.barber_id===session.user.id).slice(0,50);
    $('payment-rows').innerHTML=mine.length?mine.map(x=>`<tr><td>${dateFmt(x.created_at)}</td><td>${methodName(x.method)}</td><td>${esc(x.note||'—')}</td><td>${money(x.amount)}</td></tr>`).join(''):'<tr><td colspan="4" class="empty">Todavía no hay entregas registradas.</td></tr>';
  }
  function renderExpenses(){
    if(!isAdmin())return;
    $('expense-rows').innerHTML=expenses.length?expenses.map(x=>`<tr><td>${dateFmt(x.created_at)}</td><td>${esc(x.title)}</td><td>${esc(x.category)}</td><td>${methodName(x.payment_method)}</td><td>${money(x.amount)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">No hay gastos registrados.</td></tr>';
  }
  function renderReports(){
    if(!isAdmin())return;
    const period=$('report-period').value, anchor=selectedAnchor('report');
    $('report-period-label').textContent=periodLabel(period,anchor);
    const ss=sales.filter(x=>inPeriod(x,period,'created_at',anchor)),ee=expenses.filter(x=>inPeriod(x,period,'created_at',anchor));
    const sum=(arr,k)=>arr.reduce((a,x)=>a+Number(x[k]||0),0);
    $('rep-sales').textContent=money(sum(ss,'amount'));$('rep-commissions').textContent=money(sum(ss,'barber_share'));
    $('rep-shop').textContent=money(sum(ss,'shop_share'));$('rep-expenses').textContent=money(sum(ee,'amount'));
    $('team-report').innerHTML=team.map(t=>{
      const a=ss.filter(x=>x.barber_id===t.id);
      const delivered=payments.filter(x=>x.barber_id===t.id&&inPeriod(x,period,'created_at',anchor));
      const shop=sum(a,'shop_share'),paid=sum(delivered,'amount');
      return `<tr><td>${esc(t.full_name)}</td><td>${a.length}</td><td>${money(sum(a,'amount'))}</td><td>${money(sum(a,'barber_share'))}</td><td>${money(shop)}</td><td>${money(paid)}</td><td>${money(Math.max(0,shop-paid))}</td></tr>`;
    }).join('');
  }
  function renderTeam(){
    if(!isAdmin())return;
    const period=$('report-period').value, anchor=selectedAnchor('report');
    $('team-rows').innerHTML=team.map(t=>{
      const a=sales.filter(x=>x.barber_id===t.id&&inPeriod(x,period,'created_at',anchor));
      return `<tr><td>${esc(t.full_name)}</td><td>${esc(t.username)}</td><td>${t.role==='admin'?'Administrador':'Barbero'}</td><td>${Math.round(Number(t.commission_rate)*100)}%</td><td>${a.length}</td><td>${money(a.reduce((v,x)=>v+Number(x.amount),0))}</td></tr>`;
    }).join('');
  }
  function nameOf(id){return team.find(t=>t.id===id)?.full_name||'Usuario';}
  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function updatePrice(){
    const s=splitFor($('sale-type').value);
    $('sale-price').textContent=money(s.price);
    $('sale-split').textContent=isAdmin()?'100% para Frank · 0% barbería':`Tu comisión: ${money(s.barber)} · Barbería: ${money(s.shop)}`;
  }
  async function loadApp(){
    profile=null;
    const ps=await api('profiles?select=id,full_name,username,role,commission_rate&id=eq.'+encodeURIComponent(session.user.id));
    if(!ps?.length)throw new Error('El acceso existe, pero falta el perfil en public.profiles. Verifica que el usuario esté vinculado.');
    profile=ps[0];
    $('login-view').classList.add('hidden');$('app-view').classList.remove('hidden');
    await refresh();showPage('dashboard');
  }

  $('login-form').addEventListener('submit',async e=>{
    e.preventDefault();
    if(!apiReady()){toast('Revisa la URL y la clave pública de Supabase en config.js.');return;}
    const button=$('login-form').querySelector('button[type="submit"]');
    button.disabled=true;button.textContent='Ingresando…';
    try{
      const email=usernameEmail($('login-user').value);
      session=await auth('token?grant_type=password',{email,password:$('login-password').value});
      await loadApp();toast('Sesión iniciada correctamente.');
    }catch(err){session=null;toast('No se pudo ingresar: '+err.message);}
    finally{button.disabled=false;button.textContent='Ingresar';}
  });
  $('logout-btn').addEventListener('click',async()=>{
    try{if(session?.access_token)await fetch(baseUrl+'/auth/v1/logout',{method:'POST',headers:{apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+session.access_token}});}catch{}
    session=null;profile=null;team=[];sales=[];payments=[];expenses=[];
    $('app-view').classList.add('hidden');$('login-view').classList.remove('hidden');$('login-password').value='';setMenu(false);
  });
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
  document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.goto)));
  $('menu-toggle').addEventListener('click',()=>setMenu(!$('sidebar').classList.contains('open')));
  $('nav-backdrop').addEventListener('click',()=>setMenu(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false);});
  $('sale-type').addEventListener('change',updatePrice);
  $('dashboard-period').addEventListener('change',renderDashboard);
  $('balance-period').addEventListener('change',renderBalance);
  $('dashboard-date').addEventListener('change',renderDashboard);
  $('balance-date').addEventListener('change',renderBalance);
  $('report-date').addEventListener('change',()=>{renderReports();renderTeam();});
  $('balance-rows').addEventListener('click',e=>{
    const button=e.target.closest('[data-delete-sale]');
    if(button)deleteSale(button.dataset.deleteSale,button);
  });
  $('report-period').addEventListener('change',()=>{renderReports();renderTeam();});
  $('sale-form').addEventListener('submit',async e=>{
    e.preventDefault();const s=splitFor($('sale-type').value);
    const button=$('sale-form').querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';
    try{
      const chosen=$('sale-date').value||localDateInputValue();
      const [yy,mm,dd]=chosen.split('-').map(Number);
      const serviceDate=new Date(yy,mm-1,dd,12,0,0,0).toISOString();
      await api('sales',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({barber_id:session.user.id,service_type:$('sale-type').value,amount:s.price,barber_share:s.barber,shop_share:s.shop,payment_method:$('sale-method').value,created_at:serviceDate})});
      $('sale-form').reset();$('sale-date').value=localDateInputValue();updatePrice();await refresh();toast('Corte guardado correctamente.');showPage('dashboard');
    }catch(err){toast('No se pudo guardar el corte: '+err.message);}
    finally{button.disabled=false;button.textContent='Guardar corte';}
  });
  $('payment-form').addEventListener('submit',async e=>{
    e.preventDefault();const button=$('payment-form').querySelector('button[type="submit"]');button.disabled=true;button.textContent='Registrando…';
    try{
      await api('payments',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({barber_id:session.user.id,amount:Number($('payment-amount').value),method:$('payment-method').value,note:$('payment-note').value.trim()||null})});
      $('payment-form').reset();await refresh();toast('Entrega registrada.');
    }catch(err){toast('No se pudo registrar la entrega: '+err.message);}
    finally{button.disabled=false;button.textContent='Registrar entrega';}
  });
  $('expense-form').addEventListener('submit',async e=>{
    e.preventDefault();const button=$('expense-form').querySelector('button[type="submit"]');button.disabled=true;button.textContent='Guardando…';
    try{
      await api('expenses',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({title:$('expense-title').value.trim(),category:$('expense-category').value,amount:Number($('expense-amount').value),payment_method:$('expense-method').value,created_by:session.user.id})});
      $('expense-form').reset();await refresh();toast('Gasto guardado.');
    }catch(err){toast('No se pudo guardar el gasto: '+err.message);}
    finally{button.disabled=false;button.textContent='Guardar gasto';}
  });
  updatePrice();
  const today=localDateInputValue();
  ['sale-date','dashboard-date','balance-date','report-date'].forEach(id=>{if($(id))$(id).value=today;});
  $('today-label').textContent=new Date().toLocaleDateString('es-CO');
})();