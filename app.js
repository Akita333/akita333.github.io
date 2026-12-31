(() => {
  'use strict';

  const root = document.documentElement;
  // Local files cannot provide YouTube with an HTTP Referer. Only move the
  // two demo pages, and only when this portfolio's local preview is running.
  if (location.protocol === 'file:' && window === window.top) {
    const stage = document.querySelector('.demo-stage');
    const page = location.pathname.split('/').pop();
    if (stage && ['beneath-the-sea.html','ripple.html'].includes(page)) {
      const preview = new URL('http://localhost:7852/projects/' + page);
      const probe = new Image();
      const notice = document.createElement('p');
      notice.className = 'preview-note';
      stage.replaceChildren(notice);
      function showInstructions() {
        probe.onload = probe.onerror = null;
        clearTimeout(timeout);
        notice.textContent = 'To play the video here, run the .cmd preview launcher in the site folder and open this project in the preview.';
      }
      const timeout = setTimeout(showInstructions, 3500);
      probe.onerror = showInstructions;
      probe.onload = () => {
        if (probe.naturalWidth !== 128 || probe.naturalHeight !== 128) return showInstructions();
        clearTimeout(timeout);
        preview.searchParams.set('theme', root.dataset.theme);
        preview.hash = location.hash;
        location.replace(preview.href);
      };
      // Check a small site-specific asset, without sending a local file path.
      probe.src = new URL('/assets/images/art-thumb-2.webp?check=' + Date.now(), preview).href;
    }
  }

  const $ = (selector, host = document) => host.querySelector(selector);
  const $$ = (selector, host = document) => Array.from(host.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = $('.lightbox');
  const stage = $('.lightbox-scroll', viewer);
  const head = $('.site-header');
  const themeButton = $('.theme-toggle');
  const galleries = new Map();
  // A direct link to a section should open there without animating the
  // entire page. Smooth scrolling begins with the first in-page link.
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) root.classList.add('smooth');
  });

  function applyTheme() {
    const light = root.dataset.theme === 'light';
    themeButton.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    $('.theme-label', themeButton).textContent = light ? 'Night' : 'Day';
    $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
    // File URLs have different storage behavior across browsers. Carry the mode
    // across local pages, keeping public site URLs and in-page anchors clean.
    if (location.protocol === 'file:') {
      $$('a[href]').forEach(link => {
        const raw = link.getAttribute('href');
        if (!raw || raw.startsWith('#')) return;
        const url = new URL(link.href);
        if (url.protocol === 'file:' && url.pathname.endsWith('.html')) {
          url.searchParams.set('theme', root.dataset.theme);
          link.href = url.href;
        }
      });
    }
  }
  applyTheme();
  themeButton.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('yujin-theme', root.dataset.theme); } catch (_) {}
    const url = new URL(location.href);
    if (url.searchParams.has('theme')) {
      url.searchParams.set('theme', root.dataset.theme);
      try { history.replaceState(history.state, '', url); } catch (_) {}
    }
    applyTheme();
  });
  addEventListener('pageshow', event => {
    if (event.persisted && location.protocol !== 'file:') {
      try {
        const saved = localStorage.getItem('yujin-theme');
        if (['light','dark'].includes(saved)) root.dataset.theme = saved;
      } catch (_) {}
      applyTheme();
    }
  });
  function compactHeader() {
    if (scrollY < 14) head.classList.remove('is-compact');
    else if (scrollY > 62) head.classList.add('is-compact');
  }
  compactHeader();
  addEventListener('scroll', compactHeader, {passive: true});

  const pointer = (() => {
    const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const dot = document.createElement('span');
    const ring = document.createElement('span');
    dot.className = 'cursor-dot';
    ring.className = 'cursor-ring';
    dot.setAttribute('aria-hidden','true');
    ring.setAttribute('aria-hidden','true');
    ring.append($('.wordmark .star').cloneNode(true));
    document.body.append(dot, ring);
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0, previous = 0, visible = false;
    const place = (node, ax, ay) => {
      node.style.transform = 'translate3d('+ax+'px,'+ay+'px,0) translate(-50%,-50%)';
    };
    const check = target => {
      const link = target?.closest?.('a[href],button:not(:disabled),summary,input,select,textarea,[role="button"],.lightbox-scroll img');
      root.classList.toggle('cursor-over-link', visible && Boolean(link));
    };
    const update = () => { if (visible) check(document.elementFromPoint(x,y)); };
    const tick = time => {
      const dt = previous ? Math.min(42, time-previous) : 16;
      const weight = reduced.matches ? 1 : 1-Math.exp(-dt*.029);
      rx += (x-rx)*weight;
      ry += (y-ry)*weight;
      if (Math.hypot(rx-x,ry-y) < .1) {
        rx = x; ry = y; raf = 0; previous = 0;
      } else {
        previous = time;
        raf = requestAnimationFrame(tick);
      }
      place(ring,rx,ry);
    };
    const hide = () => {
      visible = false;
      root.classList.remove('has-custom-cursor','cursor-over-link');
      cancelAnimationFrame(raf);
      raf = 0; previous = 0;
    };
    document.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !fine.matches) { hide(); return; }
      x = event.clientX; y = event.clientY;
      place(dot,x,y);
      if (!visible) {
        visible = true;
        rx = x; ry = y;
        place(ring,x,y);
        root.classList.add('has-custom-cursor');
      }
      check(event.target);
      if (!raf) raf = requestAnimationFrame(tick);
    },{passive:true});
    document.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') hide(); },{passive:true});
    document.addEventListener('pointerout', event => { if (!event.relatedTarget) hide(); });
    document.addEventListener('keydown', event => { if (event.key === 'Tab') hide(); });
    addEventListener('blur',hide);
    document.addEventListener('scroll',update,{capture:true,passive:true});
    fine.addEventListener('change',hide);
    return {update, hide, mount: host => { host.append(dot,ring); requestAnimationFrame(update); }};
  })();

  // Rebase interrupted fades on the visible mixture. CSS transition reversal
  // can shorten just one side and cause a flash when a visitor skips ahead.
  const fadeMs=parseFloat(getComputedStyle(root).getPropertyValue('--fade'));
  const blends=new WeakMap(), pushes=new WeakMap();
  function dissolve(frames,next,activate,duration=fadeMs) {
    const weights=frames.map(frame=>Number(getComputedStyle(frame).opacity));
    const total=weights.reduce((a,b)=>a+b,0);
    for (const node of frames) blends.get(node)?.cancel();
    activate();
    for (const [i,node] of frames.entries()) {
      const from=total ? weights[i]/total : 0, to=Number(node===next);
      const retire=()=>{
        if (!to && node.parentElement===stage) {
          pushes.get(node)?.cancel();
          node.remove();
        }
      };
      if (!duration || reduced.matches || Math.abs(from-to)<.0001) { retire(); continue; }
      const animation=node.animate([{opacity:from},{opacity:to}],{
        duration, easing:'cubic-bezier(.42,0,.58,1)'
      });
      blends.set(node,animation);
      animation.onfinish=()=>{ if (blends.get(node)===animation) retire(); };
    }
  }
  // Move from just inside the available area to full size, keeping the
  // edges of the artwork visible. Outgoing images continue moving as they fade.
  function pushIn(image,running,interval) {
    if (!image) return;
    const move=pushes.get(image);
    if (reduced.matches || (image===currentImage && zoomed())) {
      move?.cancel(); pushes.delete(image); return;
    }
    if (!running) {
      if (move?.playState==='running') move.pause();
      return;
    }
    if (move?.playState==='paused') { move.play(); return; }
    if (move?.playState==='running') return;
    pushes.set(image,image.animate(
      [{transform:'scale(.957)'},{transform:'scale(1)'}],
      {duration:interval+fadeMs, easing:'linear'}
    ));
  }
  let currentImage = null;
  let session = null;
  let revision = 0;
  const zoomButton = $('.lightbox-zoom',viewer);
  const closeButton = $('.lightbox-close',viewer);
  const pages = $('.viewer-pages',viewer);
  const pageCount = $('.image-counter',pages);
  const previous = $('[data-step="-1"]',pages);
  const next = $('[data-step="1"]',pages);
  const zoomed = () => viewer.classList.contains('is-zoomed');

  function syncAll() { galleries.forEach(player => player.sync()); }
  let captionTimer=0;
  const caption=$('.lightbox-caption',viewer);
  function syncViewer(dissolve=false) {
    if (!session) return;
    const {items,at,player} = session;
    clearTimeout(captionTimer);
    const updateCaption=()=>{
      caption.textContent=items[at].caption;
      caption.classList.remove('changing');
    };
    if (dissolve && caption.textContent!==items[at].caption) {
      caption.classList.add('changing');
      captionTimer=setTimeout(updateCaption,fadeMs*.44);
    } else updateCaption();
    pageCount.textContent = ['illustrations','paintings'].includes(session.kind) ? '' : (at+1)+' / '+items.length;
    previous.disabled = !player && at===0;
    next.disabled = !player && at===items.length-1;
    pages.hidden = items.length<2;
    zoomButton.textContent = zoomed() ? 'Fit to screen' : 'Zoom in';
    stage.setAttribute('aria-label',zoomed()?'Enlarged image. Press Enter to fit.':'Image. Press Enter to enlarge.');
    pointer.update();
  }
  function fit() {
    viewer.classList.remove('is-zoomed');
    stage.style.removeProperty('--zoom-width');
    stage.scrollTop = stage.scrollLeft = 0;
  }
  function swapImage(animate = false) {
    const item = session.items[session.at];
    const ticket = ++revision;
    const incoming = new Image();
    incoming.className = 'incoming';
    incoming.src = item.src;
    incoming.alt = item.alt;
    const present = () => {
      if (ticket !== revision || !session) return;
      fit();
      stage.append(incoming);
      const transition = animate && !reduced.matches;
      dissolve(Array.from(stage.children),incoming,()=>{
        if (currentImage) {
          currentImage.className='incoming';
          currentImage.setAttribute('aria-hidden','true');
        }
        incoming.className='';
      },transition ? (session.player?fadeMs:Math.min(420,fadeMs)) : 0);
      currentImage = incoming;
      if (session.player && viewer.open) pushIn(currentImage,viewer.dataset.playing==='true',session.player.interval);
      zoomButton.disabled = false;
      syncViewer(transition);
      pointer.update();
    };
    if (!animate) present();
    else if (incoming.decode) incoming.decode().then(present,present);
    else present();
  }
  function showViewer(origin, items, at, player, kind) {
    if (viewer.open || !items.length) return;
    session = {origin,items,at:Math.max(at,0),player,kind};
    viewer.dataset.collection = kind;
    fit();
    swapImage();
    viewer.showModal();
    pointer.mount(viewer);
    closeButton.focus({preventScroll:true});
    syncAll();
  }
  function changeViewer(step) {
    if (!session) return;
    if (session.player) {
      session.player.step(step);
      return;
    }
    const target = session.at + step;
    if (!session.items[target]) return;
    session.at = target;
    swapImage(!zoomed());
  }
  function toggleZoom(event) {
    if (!session || !currentImage.naturalWidth) return;
    const bounds = currentImage.getBoundingClientRect();
    const clickImage = event.target === currentImage;
    const cx = clickImage ? (event.clientX-bounds.left)/bounds.width : .5;
    const cy = clickImage ? (event.clientY-bounds.top)/bounds.height : .5;
    if (zoomed()) fit();
    else {
      const width = Math.max(bounds.width*1.75,currentImage.naturalWidth);
      stage.style.setProperty('--zoom-width',Math.round(width)+'px');
      viewer.classList.add('is-zoomed');
      stage.scrollLeft = cx * currentImage.clientWidth - stage.clientWidth/2;
      stage.scrollTop = cy * currentImage.clientHeight - stage.clientHeight/2;
    }
    syncViewer();
    syncAll();
  }
  const asItem = link => ({
    src:link.dataset.image, alt:$('img',link).alt, caption:link.dataset.caption, link
  });
  document.addEventListener('click',event => {
    if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    const link = event.target.closest('a[data-image]');
    if (!link || typeof viewer.showModal !== 'function') return;
    event.preventDefault();
    const set = link.dataset.set;
    const player = galleries.get(link.closest('.carousel'));
    const items = $$('a[data-image]').filter(node =>
      node.dataset.set===set).map(asItem);
    const index = items.findIndex(item => item.link === link);
    showViewer(link,items,index,player,set);
  });
  previous.addEventListener('click',()=>changeViewer(-1));
  next.addEventListener('click',()=>changeViewer(1));
  closeButton.addEventListener('click',()=>viewer.close());
  zoomButton.addEventListener('click',toggleZoom);
  viewer.addEventListener('close',() => {
    if (!session) return;
    clearTimeout(captionTimer);
    caption.classList.remove('changing');
    let focus = session.origin.closest('.painting-rail') || session.origin;
    if (session.player) focus = session.items[session.at].link;
    session = null;
    revision++;
    fit();
    pointer.mount(document.body);
    for (const image of stage.children) {
      blends.get(image)?.cancel();
      pushes.get(image)?.cancel();
    }
    stage.replaceChildren();
    currentImage=null;
    if (focus?.isConnected && !focus.closest('[hidden]')) focus.focus({preventScroll:true});
    syncAll();
  });
  viewer.addEventListener('keydown', event => {
    if (!session) return;
    if (event.target===stage && event.key==='Enter') {
      event.preventDefault();
      toggleZoom(event);
    }
    if (zoomed()) return;
    if (event.code==='Space' && session.player && !event.target.closest('button')) {
      event.preventDefault(); session.player.toggle();
    } else if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault(); changeViewer(event.key==='ArrowRight' ? 1 : -1);
    }
  });

  // Swiping never turns the end of a drag into a link activation.
  function swipe(surface, onStep, onHold, allow = () => true) {
    let start, moved = false;
    surface.addEventListener('pointerdown',e => {
      moved = false;
      if (!e.isPrimary || e.button !== 0 || !allow()) return;
      start = {x:e.clientX,y:e.clientY};
      e.target.setPointerCapture(e.pointerId);
      onHold(true);
    });
    surface.addEventListener('pointercancel',() => {
      if (start) onHold(false);
      start = null;
    });
    surface.addEventListener('pointerup',e => {
      if (!start || !e.isPrimary) return;
      const dx = e.clientX-start.x;
      const dy = e.clientY-start.y;
      start = null;
      moved = Math.hypot(dx,dy)>12;
      onHold(false);
      if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.25) onStep(dx<0?1:-1);
    });
    surface.addEventListener('click',e => {
      if (moved && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); }
      moved = false;
    },true);
    surface.addEventListener('dragstart',e=>e.preventDefault());
  }
  swipe(stage,changeViewer,held=>session?.player?.hold(held),()=>!zoomed());
  let pan = null, panned = false;
  stage.addEventListener('pointerdown',e => {
    panned=false;
    if (!zoomed() || e.pointerType!=='mouse' || e.button!==0) return;
    pan={x:e.clientX,y:e.clientY,top:stage.scrollTop,left:stage.scrollLeft};
    e.target.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e => {
    if (!pan) return;
    const dx=pan.x-e.clientX, dy=pan.y-e.clientY;
    if (Math.hypot(dx,dy)>4) panned=true;
    if (panned) { stage.scrollLeft=pan.left+dx; stage.scrollTop=pan.top+dy; }
  });
  stage.addEventListener('lostpointercapture',()=>{pan=null;});
  stage.addEventListener('click', e => {
    if (!panned && e.target===currentImage) toggleZoom(e);
    panned=false;
  });

  function playback(el,onPlayback) {
    let visible = !('IntersectionObserver' in window);
    let held = false, paused = reduced.matches;
    let keyboard = false, requestedPlay = false;
    const api = {
      toggle() {
        const surface = viewer.open && session?.player === api ? viewer : el;
        paused = surface.dataset.playing === 'true';
        requestedPlay = !paused;
        api.sync();
      },
      hold(value) { held = value; api.sync(); },
      sync() {
        const full = viewer.open && session?.player===api;
        const running = !paused && !held && !document.hidden &&
          (full ? !zoomed() : !viewer.open && visible && (requestedPlay || !keyboard));
        el.dataset.playing=String(running && !full);
        if (full) viewer.dataset.playing=String(running);
        onPlayback(running,full);
      }
    };
    galleries.set(el,api);
    // Mouse hover does not interrupt an automatic transition. Keyboard focus holds the active image.
    el.addEventListener('focusin',e=>{
      if (!el.contains(e.relatedTarget)) requestedPlay=false;
      keyboard=e.target.matches(':focus-visible');api.sync();
    });
    el.addEventListener('focusout',e=>{if (!el.contains(e.relatedTarget)) { keyboard=false; api.sync(); }});
    el.addEventListener('pointerdown',()=>{keyboard=false;requestedPlay=false;});

    reduced.addEventListener('change',()=>{paused=reduced.matches;requestedPlay=false;api.sync();});
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries=>{
        visible = entries[entries.length-1].intersectionRatio>=.15;
        api.sync();
      },{threshold:[0,.15]}).observe(el);
    }
    return api;
  }
  document.addEventListener('visibilitychange',syncAll);
  $$('.carousel').forEach(el => {
    const track = $('.carousel-track',el);
    const slides = $$('.carousel-slide',track);
    const dots = $$('.carousel-dot',el);
    let current=0, timer, token=0, target=0;
    const count=slides.length;
    const interval=Number(el.dataset.autoplay);
    const gallery=playback(el,(running,full)=>{
      clearTimeout(timer);
      pushIn($('img',slides[current]),running && !full,interval);
      if (full) pushIn(currentImage,running,interval);
      if (running) timer=setTimeout(()=>gallery.step(1),interval);
    });
    gallery.interval=interval;
    const preload=i=>{
      const image=$('img',slides[i]);
      image.loading='eager';
      return image;
    };
    // Warm the next frame in advance. Do not fade out into empty space while loading.
    const warm=i=>{
      const image=preload(i);
      if (image.decode) image.decode().catch(()=>{});
    };
    warm(1%count);
    const go=async i=>{
      clearTimeout(timer);
      target=(i+count)%count;
      const id=++token;
      const image=preload(target);
      if (image.decode) await image.decode().catch(()=>{});
      if (id!==token) return;
      if (current!==target) {
        const old=slides[current], slide=slides[target];
        const needsFocus=old.contains(document.activeElement);
        dissolve(slides,slide,()=>{
          old.classList.remove('is-current');
          old.inert=true;
          old.setAttribute('aria-hidden','true');
          dots[current].removeAttribute('aria-current');
          slide.classList.add('is-current');
          slide.inert=false;
          slide.removeAttribute('aria-hidden');
          dots[target].setAttribute('aria-current','true');
        });
        current=target;
        if (needsFocus && !viewer.open) $('.image-open',slide).focus({preventScroll:true});
        if (viewer.open && session?.player===gallery) {
          session.at=current;
          swapImage(true);
        }
        warm((current+1)%count);
      }
      gallery.sync();
    };
    gallery.step=delta=>go(target+delta);
    $$('[data-step]',el).forEach(button=>button.addEventListener('click',()=>gallery.step(+button.dataset.step)));
    dots.forEach((dot,i)=>dot.addEventListener('click',()=>go(i)));
    el.tabIndex=0;
    el.setAttribute('aria-keyshortcuts','Space ArrowLeft ArrowRight');
    el.addEventListener('keydown',e=>{
      if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
        e.preventDefault();
        gallery.step(e.key==='ArrowRight'?1:-1);
      }
      if (e.code==='Space' && !e.target.closest('button')) {
        e.preventDefault();
        gallery.toggle();
      }
    });
    swipe(track,gallery.step,gallery.hold);
    gallery.sync();
  });

  // Let YouTube own the poster, controls and playback state.
  $$('.demo-stage iframe').forEach(frame => {
    frame.addEventListener('pointerenter', pointer.hide);
  });

  // One continuous belt. The second copy is only for the seam and never
  // appears in the lightbox list or in keyboard navigation.
  $$('.painting-rail').forEach(rail=>{
    const belt=$('.painting-belt',rail),run=$('.painting-run',belt);
    const originals=$$('.image-open',run);
    const twin=run.cloneNode(true);
    twin.setAttribute('aria-hidden','true');
    twin.dataset.copy='true';
    $$('a',twin).forEach((a,i)=>{
      a.tabIndex=-1;
      a.dataset.mirror=i;
      a.removeAttribute('data-image');
    });
    originals.forEach(a=>a.tabIndex=-1);
    belt.append(twin);
    rail.tabIndex=0;
    rail.setAttribute('aria-keyshortcuts','Space ArrowLeft ArrowRight Enter');
    let distance=0, position=0, speed=0, drag=null, moved=false, animation=null;
    let visible=!('IntersectionObserver' in window), paused=reduced.matches;
    const wrap=value=>((value%distance)+distance)%distance;
    const read=()=>animation ? wrap((animation.currentTime||0)*speed/1000) : position;
    const seek=value=>{
      if (!distance) return;
      position=wrap(value);
      if (animation) animation.currentTime=position/speed*1000;
      else belt.style.transform='translate3d('+(-position)+'px,0,0)';
    };
    const motion={
      sync(){
        const play=visible && !paused && !drag && !viewer.open && !document.hidden;
        rail.dataset.playing=String(play);
        if (!animation) return;
        if (play) animation.play();
        else animation.pause();
      }
    };
    galleries.set(rail,motion);
    function measure() {
      const size=run.getBoundingClientRect().width;
      if (!size || Math.abs(size-distance)<.1) return;
      const progress=distance?read()/distance:0;
      animation?.cancel();
      distance=size;
      speed=Math.max(40,Math.min(79,rail.clientWidth*.06));
      animation=belt.animate([
        {transform:'translate3d(0,0,0)'},
        {transform:'translate3d(-'+distance+'px,0,0)'}
      ],{duration:distance/speed*1000,iterations:Infinity,easing:'linear'});
      seek(progress*distance);
      motion.sync();
    }
    measure();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(run);
    else addEventListener('resize',measure);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries=>{
        visible=entries[entries.length-1].isIntersecting;
        motion.sync();
      }).observe(rail);
    }
    reduced.addEventListener('change',()=>{ paused=reduced.matches; motion.sync(); });
    rail.addEventListener('dragstart',e=>e.preventDefault());
    rail.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0) return;
      moved=false;
      drag={x:e.clientX,from:read(),id:e.pointerId};
      e.target.setPointerCapture(e.pointerId);
      motion.sync();
    });
    rail.addEventListener('pointermove',e=>{
      if (!drag || e.pointerId!==drag.id) return;
      const dx=drag.x-e.clientX;
      if (Math.abs(dx)>5) moved=true;
      if (moved) seek(drag.from+dx);
    });
    for (const name of ['pointercancel','lostpointercapture','pointerup']) {
      rail.addEventListener(name,e=>{
        if (drag?.id!==e.pointerId) return;
        drag=null; motion.sync();
      });
    }
    rail.addEventListener('click',e=>{
      if (moved && e.detail) { e.preventDefault(); e.stopPropagation(); moved=false; return; }
      const clone=e.target.closest('[data-mirror]');
      if (clone && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        originals[Number(clone.dataset.mirror)].click();
      }
    },true);
    rail.addEventListener('keydown',e=>{
      if (e.key==='ArrowRight' || e.key==='ArrowLeft') {
        e.preventDefault();
        seek(read()+(e.key==='ArrowRight'?1:-1)*rail.clientWidth*.65);
      } else if (e.code==='Space') {
        e.preventDefault(); paused=!paused; motion.sync();
      } else if(e.key==='Enter') {
        e.preventDefault();
        const center=wrap(read()+rail.clientWidth/2);
        const left=run.getBoundingClientRect().left;
        (originals.find(a=>a.getBoundingClientRect().right-left>center)||originals[0]).click();
      }
    });
  });

  // The desktop rail and the narrow sticky strip use the same real links.
  // Only the navigation container scrolls when the active section changes.
  $$('.chapter-rail').forEach(rail=>{
    const nav=$('.chapter-nav',rail);
    const links=$$('a[href^="#"]',nav);
    const sections=links.map(link=>document.getElementById(link.hash.slice(1)));
    if (!sections.length || sections.some(s=>!s)) return;
    const narrow=matchMedia('(max-width: 899px)');
    let active=-1, raf=0, resized=false;
    const reveal=link=>{
      const parent=nav.getBoundingClientRect(), item=link.getBoundingClientRect();
      if (narrow.matches) {
        if (item.left<parent.left+8 || item.right>parent.right-8) {
          nav.scrollLeft+=item.left-parent.left-(parent.width-item.width)/2;
        }
      } else {
        if (item.top<parent.top) nav.scrollTop+=item.top-parent.top;
        else if(item.bottom>parent.bottom) nav.scrollTop+=item.bottom-parent.bottom;
      }
    };
    const render=()=>{
      raf=0;
      const offset=head.getBoundingClientRect().bottom+(narrow.matches ? rail.offsetHeight : 0);
      const line=offset+Math.max(24,Math.min((innerHeight-offset)*.17,115));
      let current=0;
      for(let i=0;i<sections.length;i++){
        if(sections[i].getBoundingClientRect().top>line)break;
        current=i;
      }
      if (innerHeight+scrollY>=document.documentElement.scrollHeight-2) current=sections.length-1;
      if(current!==active || resized){
        if (active>=0) links[active].removeAttribute('aria-current');
        links[current].setAttribute('aria-current','location');
        reveal(links[current]);active=current;resized=false;
      }
    };
    function update(){ if(!raf) raf=requestAnimationFrame(render); }
    function layout(){ resized=true;update(); }
    addEventListener('scroll',update,{passive:true});
    addEventListener('resize',layout,{passive:true});
    addEventListener('pageshow',layout);
    addEventListener('hashchange',update);
    if ('ResizeObserver' in window) {
      const observer=new ResizeObserver(layout);
      observer.observe(rail);
      sections.forEach(section=>observer.observe(section));
    }
    document.fonts?.ready.then(layout);
    render();
  });

  // The three construction layers share a viewpoint.
  $$('.model-switcher').forEach(group=>{
    const controls=$$('[data-part]',group);
    const panels=$$('.model-panel',group);
    const setLayer=i=>{
      controls.forEach((button,n)=>{
        button.setAttribute('aria-pressed',String(n===i));
        panels[n].hidden=n!==i;
        panels[n].setAttribute('aria-current',String(n===i));
      });
      pointer.update();
    };
    controls.forEach((button,i)=>{
      button.addEventListener('click',()=>setLayer(i));
      button.addEventListener('keydown',e=>{
        const movement={ArrowDown:1,ArrowRight:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
        if (!movement) return;
        e.preventDefault();
        const index=(i+movement+controls.length)%controls.length;
        controls[index].focus();
        setLayer(index);
      });
    });
    setLayer(0);
  });
  $$('.comparison').forEach(group=>{
    const images=$('.compare-images',group);
    const slider=$('input[type=range]',group);
    const change=()=>{
      images.style.setProperty('--split',slider.value+'%');
      slider.setAttribute('aria-valuetext',slider.value+'% quiet, '+(100-slider.value)+'% loud');
    };
    slider.addEventListener('input',change);
    change();
  });
})();
