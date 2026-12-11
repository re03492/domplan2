let advisorGeneration = 0;
'use strict';
// DOMPLAN_REAL_HOUSING_V1
let homes = [];
let housingStatus = 'Загрузка предложений после входа…';
let housingGeneration = 0;


const companies = [
    {
        name: 'МастерДом',
        service: 'Ремонт под ключ · отделка · электрика'
    },
    {
        name: 'Новая комната',
        service: 'Покраска · обои · укладка напольных покрытий'
    },
    {
        name: 'ДомСервис',
        service: 'Сантехника · сборка мебели · мелкий ремонт'
    }
];

const $ = selector => document.querySelector(selector);

const money = value =>
    new Intl.NumberFormat('ru-RU', {
        maximumFractionDigits: 2
    }).format(value) + ' ₸';

const escapeHTML = value =>
    String(value).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));

const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2);

let state = {requests: []};
let token = sessionStorage.getItem('domplan-token') || '';
function notify(message) { $('#notice').textContent = message; }
async function api(path, method='GET', data) {
    const response = await fetch(path, {method, headers: {'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})}, ...(data === undefined ? {} : {body:JSON.stringify(data)})});
    if (!response.ok) {
        if (response.status === 401 && !path.startsWith('/auth/login')) logout();
        const error = await response.json().catch(()=>({}));
        throw Error(typeof error.detail === 'string' ? error.detail : 'Проверьте введённые данные');
    }
    return response.status === 204 ? null : response.json();
}
function logout() {
    window.dispatchEvent(new Event("domplan-catalog-logout"));
    clearAdvisor();
    token=''; sessionStorage.removeItem('domplan-token'); state.requests=[]; customOffers=[]; expenses=[]; budget=null; editing=null;
    selected.clear(); $('#expense-form').reset(); $('#request-form').reset(); $('#offer-form').reset(); $('#budget-form').reset(); $('#auth-form').reset(); $('#account-email').textContent=''; $('#logout').hidden=true; $('.layout').hidden=true; $('#auth-panel').hidden=false;
}
function safe(fn) { return async e => { try { await fn(e); } catch(err) { notify(err.message); } }; }
function formData(form) {
    return Object.fromEntries(new FormData(form));
}

const selected = new Set();

function route() {
    const name = location.hash.slice(1) || 'housing';

    const page = [
        'housing',
        'companies',
        'materials',
        'expenses',
        'advisor',
        'real-catalog'
    ].includes(name)
        ? name
        : 'housing';

    document.querySelectorAll('.page').forEach(el => {
        el.hidden = el.id !== page;
    });

    document.querySelectorAll('nav a').forEach(a => {
        const active = a.hash === '#' + page;

        a.classList.toggle('active', active);

        if (active) {
            a.setAttribute('aria-current', 'page');
        } else {
            a.removeAttribute('aria-current');
        }
    });
}

window.addEventListener('hashchange', route);

const homeIcon = `
    <svg
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
    >
        <path
            d="M12 45 50 14 88 45M22 38v46h56V38M42 84V58h17v26M30 45h12v10H30M60 45h12v10H60"
        />
    </svg>
`;

function renderHomes() {
    const query = $('#search').value.trim().toLowerCase();
    const rooms = $('#rooms').value;
    const maxPrice = $('#housing-max').value;
    const list = homes.filter(h =>
        [h.title,h.seller,h.city,h.details].join(' ').toLowerCase().includes(query) &&
        (!rooms || h.rooms === Number(rooms)) &&
        (!maxPrice || h.price <= Number(maxPrice))
    ).sort((a,b) => $('#sort').value === 'area' ? (b.area||0)-(a.area||0) : a.price-b.price);
    $('#housing-status').textContent = housingStatus || `${list.length} из ${homes.length} предложений`;
    $('#homes').innerHTML = list.map(h => `
        <article class="card housing-real-card">
            <div class="home-art" aria-label="Схематическое изображение дома">${homeIcon}</div>
            <span class="badge">${escapeHTML(h.seller)} · ${escapeHTML(h.city)}</span>
            <h3>${escapeHTML(h.title)}</h3>
            <p class="meta">${h.rooms} комн. · площадь от ${escapeHTML(h.area ?? 'уточняется')} м²</p>
            <div class="price">от ${money(h.price)}</div>
            <p class="meta">${escapeHTML(h.details)}</p>
            <p class="meta">Дата получения: ${escapeHTML(h.checked || 'не указано')} · ${escapeHTML(h.source_age || '')}</p>
            <a class="housing-source" href="${escapeHTML(productURL(h.url))}" target="_blank" rel="noopener noreferrer">Официальный источник ↗</a>
            <button type="button" class="secondary" data-home="${escapeHTML(h.code)}" aria-pressed="${selected.has(h.code)}">${selected.has(h.code)?'Убрать из сравнения':'Сравнить'}</button>
        </article>`).join('') || '<p class="muted">'+escapeHTML(housingStatus || 'По вашему запросу ничего не найдено.')+'</p>';
    renderComparison();
}

function renderComparison() {
    const list = homes.filter(h => selected.has(h.code));
    const box = $('#comparison');
    box.hidden = !list.length;
    if (!list.length) { box.replaceChildren(); return; }
    const fields = [
        ['Минимальная цена',h=>'от '+money(h.price)],
        ['Минимальная площадь',h=>h.area==null?'Уточняется':'от '+h.area+' м²'],
        ['Комнаты',h=>h.rooms], ['Город',h=>h.city], ['Застройщик',h=>h.seller], ['Дата получения',h=>h.checked]
    ];
    box.innerHTML = '<h2>Сравнение жилья</h2><p class="muted">Минимальные цена и площадь могут относиться к разным квартирам. Это не расчёт цены за м².</p>' +
        (list.length < 2 ? '<p>Выберите ещё одно предложение.</p>' : '') +
        '<div class="table-wrap"><table><thead><tr><th>Параметр</th>'+list.map(h=>'<th>'+escapeHTML(h.title)+'</th>').join('')+'</tr></thead><tbody>'+fields.map(([name,fn])=>'<tr><th>'+escapeHTML(name)+'</th>'+list.map(h=>'<td>'+escapeHTML(fn(h)??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}

async function loadRealHousing() {
    const g=++housingGeneration;
    housingStatus='Загрузка из каталога…'; renderHomes();
    try {
        const data=await api('/catalog/items');
        if(g!==housingGeneration)return;
        homes=data.filter(r=>r.category==='housing' && typeof r.code==='string' && Number.isFinite(r.price) && productURL(r.url));
        const codes=new Set(homes.map(h=>h.code));
        for(const code of selected) if(!codes.has(code))selected.delete(code);
        housingStatus=homes.length?'':'В базе пока нет предложений жилья.';
    } catch(e) {
        if(g!==housingGeneration)return;
        homes=[]; selected.clear(); housingStatus='Не удалось загрузить каталог: '+e.message;
    }
    renderHomes();
}

['search', 'rooms', 'sort', 'housing-max'].forEach(id => {
    $('#' + id).addEventListener('input', renderHomes);
});

$('#homes').addEventListener('click', e => {
    const button = e.target.closest('[data-home]');

    if (!button) {
        return;
    }

    const id = button.dataset.home;

    if (selected.has(id)) {
        selected.delete(id);
    } else {
        if(selected.size >= 4) { notify('Можно сравнить до четырёх предложений.'); return; }
        selected.add(id);
    }

    renderHomes();
});

$('#company-list').innerHTML = companies.map((c, i) => `
    <article class="card">
        <span class="badge">РЕМОНТ И УСЛУГИ</span>

        <h3>${c.name}</h3>

        <p class="meta">${c.service}</p>

        <button class="secondary" data-company="${i}">
            Выбрать компанию
        </button>
    </article>
`).join('');

companies.forEach(c => {
    $('#request-company').add(new Option(c.name, c.name));
});

$('#company-list').addEventListener('click', e => {
    const b = e.target.closest('[data-company]');

    if (b) {
        $('#request-company').value =
            companies[Number(b.dataset.company)].name;

        $('#request-company').focus();
    }
});

function renderRequests() {
    $('#requests').innerHTML = state.requests.length
        ? state.requests.map(r => `
            <div class="row">
                <div>
                    <span class="badge">СОХРАНЕНА</span>

                    <p>
                        <strong>${escapeHTML(r.company)}</strong>
                    </p>

                    <p>${escapeHTML(r.description)}</p>

                    <small>${money(r.amount)}</small>
                </div>

                <button
                    class="danger"
                    data-remove-request="${escapeHTML(r.id)}"
                    aria-label="Удалить заявку"
                >
                    Удалить
                </button>
            </div>
        `).join('')
        : '<p class="muted">Заявок пока нет. Опишите первую задачу слева.</p>';
}

$('#request-form').addEventListener('submit', safe(async e => {
    e.preventDefault(); const d=formData(e.target); d.amount=Number(d.amount);
    state.requests.unshift(await api('/api/requests','POST',d)); e.target.reset(); renderRequests(); notify('Заявка сохранена.');
}));
$('#requests').addEventListener('click',safe(async e=>{
    const b=e.target.closest('[data-remove-request]'); if(!b)return;
    await api('/api/requests/'+b.dataset.removeRequest,'DELETE'); state.requests=state.requests.filter(r=>r.id!==b.dataset.removeRequest); renderRequests();
}));
route();
renderHomes();
renderRequests();
// Материалы. Начальные цены — примеры для проверки расчётов, не реальные котировки.
const materials = {
    laminate: { unit: 'м²' },
    paint: { unit: 'л' },
    tile: { unit: 'м²' }
};

const baseOffers = [
    { id: 'l1', material: 'laminate', store: 'Магазин А', pack: 2, price: 8000, delivery: 3000 },
    { id: 'l2', material: 'laminate', store: 'Магазин Б', pack: 2.5, price: 9500, delivery: 12000 },
    { id: 'p1', material: 'paint', store: 'Магазин А', pack: 5, price: 14000, delivery: 2000 },
    { id: 'p2', material: 'paint', store: 'Магазин Б', pack: 10, price: 26000, delivery: 3500 },
    { id: 't1', material: 'tile', store: 'Магазин А', pack: 1.08, price: 5400, delivery: 5000 },
    { id: 't2', material: 'tile', store: 'Магазин Б', pack: 1.62, price: 7776, delivery: 8000 }
];

const offersKey = 'domplan-material-offers-v1';
let customOffers = [];

function validOffer(offer) {
    return offer && Object.hasOwn(materials, offer.material) &&
        typeof offer.id === 'string' && typeof offer.store === 'string' &&
        offer.store.trim().length > 0 && offer.store.length <= 80 &&
        Number.isFinite(offer.pack) && offer.pack >= 0.01 && offer.pack <= 100000 &&
        Number.isFinite(offer.price) && offer.price > 0 && offer.price <= 1000000000 &&
        Number.isFinite(offer.delivery) && offer.delivery >= 0 && offer.delivery <= 1000000000;
}

function productURL(value) {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

function calculateMaterial(offer, quantity) {
    // Ввод имеет точность до сотых: целые числа исключают ошибки дробного деления.
    const packs = Math.ceil(Math.round(quantity * 100) / Math.round(offer.pack * 100));
    const goods = packs * Math.round(offer.price * 100);
    const total = (goods + Math.round(offer.delivery * 100)) / 100;
    return { packs, total, purchased: packs * Math.round(offer.pack * 100) / 100 };
}

function renderMaterials() {
    const material = $('#material').value;
    const quantityInput = $('#quantity');
    const unit = materials[material].unit;
    $('#quantity-label').textContent = unit === 'л' ? 'Нужный объём, л' : 'Нужная площадь, м²';

    if (!quantityInput.checkValidity()) {
        $('#offers').innerHTML = '';
        $('#material-summary').textContent = 'Введите количество от 0,01 до 100 000 с точностью до сотых.';
        return;
    }

    const list = [...baseOffers, ...customOffers]
        .filter(offer => offer.material === material)
        .map(offer => ({ ...offer, ...calculateMaterial(offer, Number(quantityInput.value)) }))
        .sort((a, b) => a.total - b.total);

    $('#material-summary').textContent = list.length
        ? `Предложений: ${list.length}. Минимальная сумма с доставкой: ${money(list[0].total)}.`
        : 'Предложений пока нет. Добавьте первое ниже.';

    $('#offers').innerHTML = list.map(offer => `
        <article class="card material-card ${offer.total === list[0].total ? 'best-offer' : ''}">
            <span class="badge">${offer.total === list[0].total ? 'ЛУЧШАЯ ЦЕНА С ДОСТАВКОЙ' : 'ПРЕДЛОЖЕНИЕ МАГАЗИНА'}</span>
            <h3>${escapeHTML(offer.store)}</h3>
            <p class="meta">Упаковка: ${offer.pack} ${unit} · ${money(offer.price)}</p>
            <p class="meta">За 1 ${unit}: ${money(offer.price / offer.pack)}</p>
            <p>Количество: ${offer.packs} уп. (${offer.purchased} ${unit})<br>
                Материалы: ${money(offer.packs * offer.price)}<br>
                Доставка: ${money(offer.delivery)}</p>
            <div class="price">${money(offer.total)}</div>
            ${productURL(offer.url) ? `<a href="${escapeHTML(productURL(offer.url))}" target="_blank" rel="noopener noreferrer">Открыть товар ↗</a>` : ''}
            ${customOffers.some(item => item.id === offer.id) ? `<button type="button" class="danger" data-delete-offer="${escapeHTML(offer.id)}">Удалить предложение</button>` : ''}
        </article>
    `).join('');
}

function updatePackLabel() {
    $('#pack-label').textContent = 'В упаковке, ' + materials[$('#offer-material').value].unit;
}

$('#material').addEventListener('change', () => {
    $('#offer-material').value = $('#material').value;
    updatePackLabel();
    renderMaterials();
});
$('#quantity').addEventListener('input', renderMaterials);
$('#offer-material').addEventListener('change', updatePackLabel);

$('#offer-form').addEventListener('submit', safe(async event => {
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    const data = formData(event.target);
    const offer = {
        id: uid(), material: data.material, store: data.store.trim(),
        pack: Number(data.pack), price: Number(data.price),
        delivery: Number(data.delivery), url: data.url.trim()
    };
    if (!validOffer(offer)) {
        $('#offer-message').textContent = 'Проверьте название магазина и числовые значения.';
        return;
    }
    if (offer.url && !productURL(offer.url)) {
        $('#offer-message').textContent = 'Укажите ссылку с http:// или https://.';
        return;
    }
    delete offer.id; customOffers.push(await api('/api/offers','POST',offer));
    $('#offer-message').textContent = 'Предложение сохранено.';
    event.target.reset();
    $('#material').value = offer.material;
    $('#offer-material').value = offer.material;
    updatePackLabel();
    renderMaterials();
}));

$('#offers').addEventListener('click', safe(async event => {
    const button = event.target.closest('[data-delete-offer]');
    if (!button) return;
    await api('/api/offers/'+button.dataset.deleteOffer,'DELETE');
    customOffers = customOffers.filter(offer => offer.id !== button.dataset.deleteOffer);
    $('#offer-message').textContent = 'Предложение удалено.';
    renderMaterials();
}));

updatePackLabel();
renderMaterials();

let expenses=[], budget=null, editing=null;
const categories=['Жильё','Ремонт','Материалы','Мебель','Другое'];
function resetExpense(){editing=null; $('#expense-form').reset(); $('#expense-form').elements.date.value=new Date().toLocaleDateString('en-CA'); $('#expense-submit').textContent='Добавить'; $('#cancel-edit').hidden=true;}
function renderExpenses(){
 const total=expenses.reduce((sum,r)=>sum+r.amount,0), limit=budget?.amount||0;
 $('#budget-total').textContent=money(limit); $('#spent-total').textContent=money(total); $('#balance-total').textContent=money(limit-total); $('#balance-total').classList.toggle('negative',total>limit);
 $('#budget-progress').value=limit?Math.min(100,total/limit*100):0; $('#budget-percent').textContent=limit?`${(total/limit*100).toFixed(1)}% использовано`:'Установите бюджет';
 $('#category-totals').innerHTML=categories.map(c=>{const n=expenses.filter(r=>r.category===c).reduce((sum,r)=>sum+r.amount,0);return `<div class="category-line"><span>${c}</span><progress max="${total||1}" value="${n}"></progress><strong>${money(n)}</strong></div>`}).join('');
 const filter=$('#expense-filter').value;
 $('#expense-list').innerHTML=expenses.filter(r=>!filter||r.category===filter).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(r=>`<tr><td>${escapeHTML((r.date||'').slice(0,10))}</td><td>${escapeHTML(r.title)}</td><td>${escapeHTML(r.category)}</td><td>${money(r.amount)}</td><td><button class="secondary" data-edit="${r.id}">Изменить</button> <button class="danger" data-delete="${r.id}">Удалить</button></td></tr>`).join('')||'<tr><td colspan="5">Расходов пока нет.</td></tr>';
}
$('#budget-form').addEventListener('submit',safe(async e=>{e.preventDefault();const d={amount:Number(e.target.elements.amount.value)};budget=await api('/api/budget'+(budget?'/'+budget.id:''),budget?'PUT':'POST',d);renderExpenses();}));
$('#expense-form').addEventListener('submit',safe(async e=>{e.preventDefault();const d=formData(e.target);d.amount=Number(d.amount);d.date+='T00:00:00';const item=await api('/api/expenses'+(editing?'/'+editing:''),editing?'PUT':'POST',d);expenses=expenses.filter(r=>r.id!==item.id);expenses.unshift(item);resetExpense();renderExpenses();}));
$('#expense-list').addEventListener('click',safe(async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.delete){if(!confirm('Удалить расход?'))return;await api('/api/expenses/'+b.dataset.delete,'DELETE');expenses=expenses.filter(r=>r.id!==b.dataset.delete);if(editing===b.dataset.delete)resetExpense();renderExpenses();}else if(b.dataset.edit){const r=expenses.find(x=>x.id===b.dataset.edit);editing=r.id;const f=$('#expense-form');for(const k of ['title','category','amount'])f.elements[k].value=r[k];f.elements.date.value=(r.date||'').slice(0,10);$('#expense-submit').textContent='Сохранить';$('#cancel-edit').hidden=false;f.scrollIntoView({behavior:'smooth'});}}));
$('#cancel-edit').addEventListener('click',resetExpense); $('#expense-filter').addEventListener('change',renderExpenses);
async function loadAccount(){const me=await api('/auth/me');const [requests,offers,items,budgets]=await Promise.all(['requests','offers','expenses','budget'].map(k=>api('/api/'+k)));state.requests=requests;customOffers=offers;expenses=items;budget=budgets[0]||null;$('#account-email').textContent=me.email;$('#logout').hidden=false;$('#auth-panel').hidden=true;$('.layout').hidden=false;$('#budget-form').elements.amount.value=budget?.amount??'';resetExpense();renderRequests();renderMaterials();renderExpenses();route();window.dispatchEvent(new Event("domplan-catalog-login"));if(location.hash==='#advisor')loadExternalSources().catch(err=>notify(err.message));}
$('#auth-form').addEventListener('submit',async e=>{e.preventDefault();$('#auth-error').textContent='';try{const d=formData(e.target);if(e.submitter?.value==='register')await api('/auth/register','POST',d);const result=await api('/auth/login','POST',d);token=result.access_token;sessionStorage.setItem('domplan-token',token);await loadAccount();e.target.reset();}catch(err){$('#auth-error').textContent=err.message;}});
$('#logout').addEventListener('click',logout); if(token)loadAccount().catch(err=>{logout();$('#auth-error').textContent=err.message;});


// DomPlan AI and external catalogs
async function loadExternalSources() {
    const generation = advisorGeneration;
    const sources = await api('/catalog/sources');
    if (generation !== advisorGeneration) return;
    const target = $('#external-sources');
    target.replaceChildren();
    for (const source of sources) {
        const card = document.createElement('article');
        card.className = 'card';
        const title = document.createElement('h3'); title.textContent = source.name;
        const desc = document.createElement('p'); desc.textContent = source.category + ' · ' + source.description;
        const link = document.createElement('a'); link.href = source.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Открыть каталог';
        card.append(title, desc, link); target.append(card);
    }
}
$('#refresh-sources').addEventListener('click', safe(loadExternalSources));
window.addEventListener('hashchange', () => {
    if (location.hash === '#advisor' && token) loadExternalSources().catch(err => notify(err.message));
});
$('#advisor-form').addEventListener('submit', async e => {
    e.preventDefault();
    const generation = advisorGeneration;
    const form = e.target, button = form.querySelector('button'), out = $('#advisor-answer');
    button.disabled = true; out.textContent = 'Ассистент готовит ответ…';
    try {
        const result = await api('/assistant/ask','POST',{question:form.elements.question.value.trim(),include_budget:form.elements.include_budget.checked});
        if (generation === advisorGeneration) out.textContent = result.answer;
    } catch (err) { if (generation === advisorGeneration) out.textContent = err.message; }
    finally { button.disabled = false; }
});
function clearAdvisor() {
    advisorGeneration++;
    $('#advisor-form').reset(); $('#advisor-answer').textContent = ''; $('#external-sources').replaceChildren();
}

// Load shared housing data from FastAPI after account initialization.
$('#housing-refresh').addEventListener('click',()=>{if(token)loadRealHousing();});
window.addEventListener('domplan-catalog-login',loadRealHousing);
window.addEventListener('domplan-catalog-logout',()=>{
    housingGeneration++; homes=[]; selected.clear(); housingStatus='Войдите для загрузки каталога.'; renderHomes();
});
