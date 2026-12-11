
// External catalog UI (uses existing api() and JWT)
(() => {
    const $c = id => document.getElementById(id);
    let items=[], chosen=new Set(), visible=[], generation=0;
    const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
    const price=r=>Number(r.price).toLocaleString('ru-RU')+' ₸ · '+r.unit;
    function render(){
        const cat=$c('catalog-category').value, q=$c('catalog-search').value.toLowerCase().trim();
        const max=$c('catalog-max').value, rooms=$c('catalog-rooms').value;
        $c('catalog-rooms').disabled=cat!=='housing';
        visible=items.filter(r=>r.category===cat && (!q || (r.title+' '+r.seller+' '+r.details).toLowerCase().includes(q)) && (!max || r.price<=Number(max)) && (cat!=='housing'||!rooms||r.rooms===Number(rooms))).sort((a,b)=>a.price-b.price);
        const cards=$c('catalog-cards');cards.replaceChildren();
        $c('catalog-status').textContent=visible.length+' предложений';
        for(const r of visible){
            const card=document.createElement('article');card.className='card';
            const badge=text('span',r.seller+' · '+r.city);badge.className='badge';
            const p=text('div',price(r));p.className='price';
            const source=text('a','Оригинал предложения');source.href=r.url;source.target='_blank';source.rel='noopener noreferrer';
            const note=text('small','Получено: '+r.checked+' · '+r.source_age);note.className='muted';
            const button=text('button',chosen.has(r.code)?'Убрать из сравнения':'Сравнить');button.type='button';button.className='secondary';
            button.addEventListener('click',()=>{if(chosen.has(r.code))chosen.delete(r.code);else if(chosen.size<4)chosen.add(r.code);else{alert('Можно сравнить до 4 предложений.');return;}render();});
            card.append(badge,text('h3',r.title),p,text('p',r.details),note,document.createElement('br'),source,button);cards.append(card);
        }
        const cmp=$c('catalog-comparison');cmp.replaceChildren();
        if(!chosen.size){cmp.append(text('p','Пока ничего не выбрано.'));return;}
        const table=document.createElement('table');const header=document.createElement('tr');for(const v of ['Предложение','Цена и единица','Характеристики',''])header.append(text('th',v));table.append(header);
        for(const r of items.filter(x=>chosen.has(x.code))){const tr=document.createElement('tr');for(const v of [r.title,price(r),r.details])tr.append(text('td',v));const td=document.createElement('td'),btn=text('button','Убрать');btn.type='button';btn.addEventListener('click',()=>{chosen.delete(r.code);render();});td.append(btn);tr.append(td);table.append(tr);}cmp.append(table);
    }
    async function load(){const g=generation;$c('catalog-status').textContent='Загрузка…';try{const data=await api('/catalog/items');if(g!==generation)return;items=data;render();}catch(e){if(g===generation)$c('catalog-status').textContent=e.message;}}
    $c('catalog-load').addEventListener('click',load);
    for(const id of ['catalog-category','catalog-search','catalog-max','catalog-rooms'])$c(id).addEventListener('input',render);
    window.addEventListener('hashchange',()=>{if(location.hash==='#real-catalog'&&token)load();});
    window.addEventListener('domplan-catalog-login',()=>{if(location.hash==='#real-catalog')load();});
    window.addEventListener('domplan-catalog-logout',()=>{generation++;items=[];chosen.clear();visible=[];$c('catalog-ai-form').reset();$c('catalog-ai-answer').textContent='';render();});
    $c('catalog-ai-form').addEventListener('submit',async e=>{e.preventDefault();const g=generation,form=e.target,out=$c('catalog-ai-answer'),button=form.querySelector('button');const codes=chosen.size?[...chosen]:visible.map(r=>r.code).slice(0,30);if(!codes.length){out.textContent='Сначала загрузите и выберите предложения.';return;}button.disabled=true;out.textContent='Получение рекомендации…';try{const result=await api('/catalog/advice','POST',{question:form.elements.question.value.trim(),codes,include_budget:form.elements.include_budget.checked});if(g===generation)out.textContent=result.answer;}catch(err){if(g===generation)out.textContent=err.message;}finally{button.disabled=false;}});
})();
