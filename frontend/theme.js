// DomPlan themes and housing photographs. No backend changes.
(() => {
    const key = 'domplan-color-theme';
    const control = document.getElementById('domplan-theme');
    if (!control) return;
    const modes = ['original','light','dark'];
    let initial = 'original';
    try { initial = localStorage.getItem(key) || initial; } catch (_) {}
    function apply(mode) {
        if (!modes.includes(mode)) mode = 'original';
        document.documentElement.dataset.domplanTheme = mode;
        control.value = mode;
        try { localStorage.setItem(key,mode); } catch (_) {}
    }
    apply(initial);
    control.addEventListener('change', () => apply(control.value));
    // CC0 photographs are examples of architecture, NOT the advertised buildings.
    const photos = [
        {url:'https://upload.wikimedia.org/wikipedia/commons/7/78/Modern_apartment_building_%28Unsplash%29.jpg',credit:'Grant Lemons',source:'https://commons.wikimedia.org/wiki/File:Modern_apartment_building_(Unsplash).jpg'},
        {url:'https://upload.wikimedia.org/wikipedia/commons/8/83/Modern_residential_facade_%28Unsplash%29.jpg',credit:'Samuel Zeller',source:'https://commons.wikimedia.org/wiki/File:Modern_residential_facade_(Unsplash).jpg'}
    ];
    const gallery = {
        promenade:'https://bi.group/ru/landing/dreamcity-promenade',
        art:'https://bi.group/ru/landing/dreamcity-art',
        nexpo:'https://bi.group/ru/landing/dreamcity-nexpo'
    };
    function link(url, label) {
        const a=document.createElement('a'); a.href=url; a.textContent=label;
        a.target='_blank'; a.rel='noopener noreferrer'; return a;
    }
    function addPhoto(card) {
        if(card.querySelector('.dp-housing-photo')) return;
        const title=card.querySelector('h3')?.textContent.toLowerCase() || '';
        const type=Object.keys(gallery).find(k=>title.includes('dream city') && title.includes(k));
        // No photos for material offers in the shared catalog.
        if(!type && !card.closest('#homes')) return;
        const p=photos[type==='art'?1:0];
        const figure=document.createElement('figure');figure.className='dp-housing-photo';
        const image=document.createElement('img'); image.alt='Фото-пример архитектуры, не изображение данного ЖК'; image.loading='lazy'; image.decoding='async'; image.referrerPolicy='no-referrer';
        const caption=document.createElement('figcaption');caption.append('Фото-пример (не этот ЖК) · ',link(p.source,p.credit+' / CC0'));
        if(type) caption.append(' · ',link(gallery[type],'Фото ЖК у застройщика ↗'));
        image.addEventListener('error',()=>{const unavailable=document.createElement('div');unavailable.className='dp-photo-unavailable';unavailable.textContent='Фото недоступно';image.replaceWith(unavailable);},{once:true});
        image.src=p.url; figure.append(image,caption);
        const old=card.querySelector('.home-art'); if(old)old.replaceWith(figure);else card.prepend(figure);
    }
    function watch(id) {
        const list=document.getElementById(id); if(!list)return;
        const render=()=>list.querySelectorAll('.card').forEach(addPhoto);
        // Observe direct children only; adding a photo inside a card will not trigger a loop.
        new MutationObserver(render).observe(list,{childList:true}); render();
    }
    watch('homes'); watch('catalog-cards');
})();
